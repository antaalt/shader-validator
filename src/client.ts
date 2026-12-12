import * as vscode from "vscode";
import * as cp from "child_process";
import fs from 'fs';
import path from 'path';
import os from 'os';

import {
    createStdioOptions,
    createUriConverters,
    startServer
} from './wasm-wasi-lsp'; // Should import from @vscode/wasm-wasi-lsp, but version not based on last released wasm-wasi version
import { MountPointDescriptor, ProcessOptions, Wasm } from "@vscode/wasm-wasi/v1";
import {
    CloseAction,
    CloseHandlerResult,
    ConfigurationParams,
    ConfigurationRequest,
    ErrorAction,
    ErrorHandler,
    ErrorHandlerResult,
    LanguageClient,
    LanguageClientOptions,
    Message,
    Middleware,
    ProtocolNotificationType,
    ProvideDocumentSymbolsSignature,
    RequestType,
    ResponseError,
    ServerOptions,
    Trace,
    TransportKind
} from 'vscode-languageclient/node';
import { sidebar } from "./extension";

export enum ServerPlatform {
    windows,
    linux,
    wasi,
}

export enum ServerStatus {
    running,
    stopped,
    error,
}

export function isRunningOnWeb() : boolean {
    // Web environment is detected with no fallback on child process which is not supported there.
    return typeof cp.spawn !== 'function' || typeof process === 'undefined';
}

// Vscode workspaceConfiguration is relying on proxy object, so we cannot directly modify it.
function getVsCodeConfigAsPlainObject(config: vscode.WorkspaceConfiguration): any {
    // Small hack to handle tedious to transform proxy object used by workspaceConfiguration.
    return JSON.parse(JSON.stringify(config));
}

function resolveConfigurationVSCodeVariables(config: any): any {
    console.debug("initial configuration", config);
    // Only solve them for path variables.
    // Copy the config instead of aliasing it, else writing a resolved entry clears the one we are still reading from.
    let resolvedConfigObject = { ...config };
    resolvedConfigObject["includes"] = (config["includes"] ?? []).map((include: string) => {
        return resolveVSCodeVariables(include);
    });
    resolvedConfigObject["glsl"] = Object.fromEntries(
        Object.entries(config["glsl"] ?? {}).map(([key, value]) => {
            return [key, (key == "preamble") ? resolveVSCodeVariables(value as string) : value];
        })
    );
    resolvedConfigObject["wgsl"] = Object.fromEntries(
        Object.entries(config["wgsl"] ?? {}).map(([key, value]) => {
            if (key == "packageRoot") {
                return [key, resolveVSCodeVariables(value as string)];
            } else if (key == "packages") {
                return [key, Object.fromEntries(
                    Object.entries(value ?? {}).map(([name, path]) => {
                        return [name, resolveVSCodeVariables(path as string)];
                    })
                )];
            } else {
                return [key, value];
            }
        })
    );
    resolvedConfigObject["configOverride"] = resolveVSCodeVariables(config["configOverride"]);
    resolvedConfigObject["serverPath"] = resolveVSCodeVariables(config["serverPath"]);
    resolvedConfigObject["pathRemapping"] = Object.fromEntries(
        Object.entries(config["pathRemapping"] ?? {}).map(([key, value]) => {
            return [key, resolveVSCodeVariables(value as string)];
        })
    );
    console.debug("resolved configuration", resolvedConfigObject);
    return resolvedConfigObject;
}

function getConfigurationAsString(): string {
    const config = vscode.workspace.getConfiguration("shader-validator");
    const configObject = getVsCodeConfigAsPlainObject(config);
    let resolvedConfigObject = resolveConfigurationVSCodeVariables(configObject);
    return JSON.stringify(resolvedConfigObject);
}

export function resolveVSCodeVariables(content: string) : string {
    // Check value might be undefined
    if (!content) {
        return "";
    }
    return content.replace(/\$\{(.*?)\}/g, (_match: string, variable: string) : string => {
        // Solve these https://code.visualstudio.com/docs/reference/variables-reference
        if (variable.startsWith("env:")) {
            const substitution = process.env[variable.slice(4)];
            if (typeof substitution === "string") {
                return substitution;
            }
        } else if (variable === "userHome") {
            return os.homedir();
        } else if (variable === "workspaceFolder") {
            // TODO: This fail on wasi somehow (return /\\/myfile.glsl, workspace not part of workspaceFolders somehow...)
            let folders = vscode.workspace.workspaceFolders;
            if (folders !== undefined && folders.length > 0) {
                // Pick first workspace and ignores others.
                return folders[0].uri.fsPath;
            }
        } else {
            console.warn(`Cannot resolve vs code variable ${variable} in ${content}.`);
        }
        // All others variable are relative to currently opened file and will be a pain to implement so ignoring them for now.
        return "";
    });
}
function getChannelName(): string {
    return 'Shader language Server';
}

// An output channel content cannot be read back through the vscode API.
// So mirror it to the console when running tests, where it gets forwarded to the terminal running the suite.
class ConsoleTeeOutputChannel implements vscode.OutputChannel {
    private inner: vscode.OutputChannel;
    private disposed: boolean = false;
    constructor(inner: vscode.OutputChannel) {
        this.inner = inner;
    }
    get name(): string {
        return this.inner.name;
    }
    append(value: string): void {
        console.log(value);
        if (!this.disposed) {
            this.inner.append(value);
        }
    }
    appendLine(value: string): void {
        console.log(value);
        if (!this.disposed) {
            this.inner.appendLine(value);
        }
    }
    replace(value: string): void {
        console.log(value);
        if (!this.disposed) {
            this.inner.replace(value);
        }
    }
    clear(): void {
        if (!this.disposed) {
            this.inner.clear();
        }
    }
    show(column?: vscode.ViewColumn | boolean, preserveFocus?: boolean): void {
        if (!this.disposed) {
            this.inner.show(column as vscode.ViewColumn, preserveFocus);
        }
    }
    hide(): void {
        if (!this.disposed) {
            this.inner.hide();
        }
    }
    dispose(): void {
        if (!this.disposed) {
            this.disposed = true;
            this.inner.dispose();
        }
    }
}

function createServerOutputChannel(extensionMode: vscode.ExtensionMode) : vscode.OutputChannel {
    const channel = vscode.window.createOutputChannel(getChannelName());
    return extensionMode === vscode.ExtensionMode.Test ? new ConsoleTeeOutputChannel(channel) : channel;
}

export class ServerVersion {
    path: vscode.Uri;
    cwd: vscode.Uri;
    version: string;
    platform: ServerPlatform;

    constructor(extensionUri: vscode.Uri) {
        this.platform = ServerVersion.getServerPlatform();
        let userServerPathAndVersion = ServerVersion.getUserServerPathAndVersion(this.platform);
        let folders = vscode.workspace.workspaceFolders;
        if (userServerPathAndVersion) {
            this.version = userServerPathAndVersion[1];
            this.path = ServerVersion.getPlatformBinaryUri(extensionUri, userServerPathAndVersion[0], this.platform);
            this.cwd = (folders !== undefined && folders.length > 0) ? folders[0].uri : ServerVersion.getPlatformBinaryDirectoryPath(extensionUri, userServerPathAndVersion[0], this.platform);
            if (!this.isValidVersion()) {
                vscode.window.showWarningMessage(`${this.version} is not compatible with this extension (Expecting ${ServerVersion.getBundledVersion()}). Server may crash or behave weirdly.`);
            }
        } else {
            // Get bundled version as user
            console.info(`No server path found. Using bundled server.`);
            this.version = ServerVersion.getBundledVersion();
            this.path = ServerVersion.getPlatformBinaryUri(extensionUri, null, this.platform);
            this.cwd = (folders !== undefined && folders.length > 0) ? folders[0].uri : ServerVersion.getPlatformBinaryDirectoryPath(extensionUri, null, this.platform);
        }
    }
    private static getUserServerPathAndVersion(platform: ServerPlatform) : [string, string] | null {
        if (platform === ServerPlatform.wasi) {
            return null; // Bundled wasi version
        } else {
            // Check configuration.
            let serverPath = vscode.workspace.getConfiguration("shader-validator").get<string>("serverPath");
            if (serverPath && serverPath.length > 0) {
                let serverVersion = ServerVersion.getServerVersion(serverPath, platform);
                if (serverVersion) {
                    console.info(`shader-validator.serverPath found: ${serverPath}`);
                    return [serverPath, serverVersion];
                } else {
                    console.warn("shader-validator.serverPath not found.");
                }
            }
            // Check environment variables
            if (process.env.SHADER_LANGUAGE_SERVER_EXECUTABLE_PATH !== undefined) {
                let envPath = process.env.SHADER_LANGUAGE_SERVER_EXECUTABLE_PATH;
                let serverVersion = ServerVersion.getServerVersion(envPath, platform);
                if (serverVersion) {
                    console.info(`SHADER_LANGUAGE_SERVER_EXECUTABLE_PATH found: ${envPath}`);
                    return [envPath, serverVersion];
                } else {
                    console.warn("SHADER_LANGUAGE_SERVER_EXECUTABLE_PATH server path not found.");
                }
            }
            // Use bundled executables.
            console.info("No server path user settings found. Using bundled executable.");
            return null;
        }
    }
    static getBundledVersion() : string {
        return "shader-language-server v" + vscode.extensions.getExtension('antaalt.shader-validator')!.packageJSON.server_version;
    }
    private static getServerVersion(serverPath: string | null, platform: ServerPlatform) : string | null {
        if (isRunningOnWeb() || platform === ServerPlatform.wasi || serverPath === null) {
            // Bundled version always used on the web as we cant access external folders.
            // For wasi, we need some runner to test version & we cant do this here. So ignore check.
            return this.getBundledVersion();
        } else {
            // Get the server version if using a custom server (if serverPath is not null)
            // If we are using the bundled server, we never reach this path. Good because its a bit heavy on startup.
            if (fs.existsSync(serverPath)) {
                const result = cp.execSync(serverPath + " --version");
                const version = result.toString("utf8").trim();
                return version;
            } else {
                return null;
            }
        }
    }
    isValidVersion() {
        return this.version === ServerVersion.getBundledVersion();
    }
    static getPlatformBinaryDirectoryPath(extensionUri: vscode.Uri, serverPath: string | null, platform: ServerPlatform) : vscode.Uri {
        if (serverPath) {
            return vscode.Uri.file(path.dirname(serverPath));
        } else {
            // CI is handling the copy to bin folder to avoid storage of exe on git.
            // Should only support arm64 & x64
            switch (platform) {
            case ServerPlatform.windows:
                return vscode.Uri.joinPath(extensionUri, `bin/win32-${process.arch}/`);
            case ServerPlatform.linux:
                return vscode.Uri.joinPath(extensionUri, `bin/linux-${process.arch}`);
            case ServerPlatform.wasi:
                return vscode.Uri.joinPath(extensionUri, "bin/wasi/");
            }
        }
    }
    static getPlatformBinaryName(serverPath: string | null, platform: ServerPlatform) : string {
        if (serverPath) {
            return path.basename(serverPath);
        } else {
            switch (platform) {
                case ServerPlatform.windows:
                    return "shader-language-server.exe";
                case ServerPlatform.linux:
                    return "shader-language-server";
                case ServerPlatform.wasi:
                    return "shader-language-server.wasm";
            }
        }
    }
    // Absolute path as uri
    static getPlatformBinaryUri(extensionUri: vscode.Uri, serverPath: string | null, platform: ServerPlatform) : vscode.Uri {
        return vscode.Uri.joinPath(ServerVersion.getPlatformBinaryDirectoryPath(extensionUri, serverPath, platform), ServerVersion.getPlatformBinaryName(serverPath, platform));
    }
    static getServerPlatform() : ServerPlatform {
        let useWasiServer = vscode.workspace.getConfiguration("shader-validator").get<boolean>("useWasiServer")!;
        if (isRunningOnWeb() || useWasiServer) {
            return ServerPlatform.wasi;
        } else {
            // Dxc only built for linux x64 & windows x64 & arm. Fallback to WASI for every other situations.
            switch (process.platform) {
                case "win32":
                    return (process.arch === 'x64' || process.arch === 'arm64') ? ServerPlatform.windows : ServerPlatform.wasi;
                case "linux":
                    return (process.arch === 'x64') ? ServerPlatform.linux : ServerPlatform.wasi;
                default:
                    return ServerPlatform.wasi;
            }
        }
    }
};

function getMiddleware() : Middleware {
    return {
        async provideDocumentSymbols(document: vscode.TextDocument, token: vscode.CancellationToken, next: ProvideDocumentSymbolsSignature) {
            const result = await next(document, token);
            if (result) {
                // /!\ Type casting need to match server data sent. /!\ 
                let resultArray = result as vscode.DocumentSymbol[];
                sidebar.onDocumentSymbols(document.uri, resultArray);
            }
            return result;
        },
        workspace: {
            async configuration(params: ConfigurationParams, token: vscode.CancellationToken, next : ConfigurationRequest.HandlerSignature) {
                // Here we resolve vscode variables ourselves as there is no API for this.
                // see https://github.com/microsoft/vscode/issues/140056
                let result = await next(params, token);
                if (result instanceof ResponseError) {
                    console.error(`Error when requesting workspace configuration: ${result.message}`);
                    return result;
                } else {
                    let resultArray = result as any[];
                    return resultArray.map(config => resolveConfigurationVSCodeVariables(config));
                }
            }
        }
    };
}

class ShaderErrorHandler implements ErrorHandler {
    private server: ShaderLanguageClient;
    constructor(server: ShaderLanguageClient) {
        this.server = server;
    }
    public error(_error: Error, _message: Message, count: number): ErrorHandlerResult {
        this.server.updateStatus(ServerStatus.error);
        return { action: ErrorAction.Shutdown };
    }
    public closed(): CloseHandlerResult {
        this.server.updateStatus(ServerStatus.error);
        return { action: CloseAction.DoNotRestart, message: `The shader language server crashed. Set shader-validator.trace.server to messages or verbose for more information.` }; 
    }
}

export class ShaderLanguageClient {
    private client: LanguageClient | null = null;
    private channel: vscode.OutputChannel | null = null;
    private errorHandler: ShaderErrorHandler;
    private serverVersion: ServerVersion;
    private serverStatus: ServerStatus = ServerStatus.stopped;
    private statusChangedCallback: (status: ServerStatus) => void;
    private static isWebTest: boolean;

    constructor(context: vscode.ExtensionContext) {
        this.statusChangedCallback = (status) => {};
        this.serverVersion = new ServerVersion(context.extensionUri);
        this.errorHandler = new ShaderErrorHandler(this);
        ShaderLanguageClient.isWebTest = isRunningOnWeb() && context.extensionMode === vscode.ExtensionMode.Test;
    }

    onStatusChanged(statusChangedCallback: (status: ServerStatus) => void) {
        this.statusChangedCallback = statusChangedCallback;
    }

    async start(context: vscode.ExtensionContext, updateServerUsed: boolean): Promise<ServerStatus> {
        if (this.serverStatus === ServerStatus.running) {
            return ServerStatus.running;
        }
        let levelString = vscode.workspace.getConfiguration("shader-validator").get<string>("trace.server")!;
        let level = Trace.fromString(levelString);
        switch (level) {
            case Trace.Verbose:
            case Trace.Compact:
            case Trace.Messages:
                this.channel = createServerOutputChannel(context.extensionMode);
                // Make logs display conveniently when in debug.
                if (context.extensionMode === vscode.ExtensionMode.Development) {
                    this.channel.show();
                }
                break;
            case Trace.Off:
                this.channel = null;
                break;
        }
        if (updateServerUsed) {
            this.updateServerVersion(context.extensionUri);
        }
        this.client = await this.createLanguageClient(context);
        this.serverStatus = this.client !== null ? ServerStatus.running : ServerStatus.error;
        return this.serverStatus;
    }
    async restart(context: vscode.ExtensionContext) {
        await this.stop();
        await this.start(context, true);
    }
    async stop() {
        await this.client?.stop(100).catch(_ => {});
        this.dispose();
        this.serverStatus = ServerStatus.stopped;
    }
    updateServerVersion(extensionUri: vscode.Uri) {
        this.serverVersion = new ServerVersion(extensionUri);
    }
    updateStatus(status: ServerStatus) {
        this.serverStatus = status;
        this.statusChangedCallback(status);
    }
    getServerStatus(): ServerStatus {
        return this.serverStatus;
    }
    getServerPath(): vscode.Uri {
        return this.serverVersion.path;
    }
    getServerVersion(): string {
        return this.serverVersion.version;
    }
    isServerVersionValid(): boolean {
        return this.serverVersion.isValidVersion();
    }
    showLogs() {
        if (this.channel) {
            this.channel.show(false);
        }
    }
    dispose() {
        this.client?.dispose(100).catch(_ => {});
        this.channel?.dispose();
    }
    sendNotification<P, RO>(type: ProtocolNotificationType<P, RO>, params?: P): Promise<void> {
        return this.client!.sendNotification(type, params);
    }
    sendRequest<P, R, E>(type: RequestType<P, R, E>, params: P): Promise<R> {
        return this.client!.sendRequest(type, params);
    }
    uriAsString(uri: vscode.Uri): string {
        return this.client!.code2ProtocolConverter.asUri(uri);
    }
    stringAsUri(str: string): vscode.Uri {
        return this.client!.protocol2CodeConverter.asUri(str);
    }
    log(message: string) {
        if (this.channel) {
            this.channel.appendLine(message);
        }
    }
    static getSupportedLangId() {
        return ["hlsl", "glsl", "wgsl", "slang"];
    }
    static isEnabledLangId(langId: string) {
        let hlslSupported = vscode.workspace.getConfiguration("shader-validator").get<boolean>("hlsl.enabled")!;
        let slangSupported = vscode.workspace.getConfiguration("shader-validator").get<boolean>("slang.enabled")!;
        let glslSupported = vscode.workspace.getConfiguration("shader-validator").get<boolean>("glsl.enabled")!;
        let wgslSupported = vscode.workspace.getConfiguration("shader-validator").get<boolean>("wgsl.enabled")!;
        switch(langId) {
            case "hlsl": return hlslSupported;
            case "glsl": return glslSupported;
            case "wgsl": return wgslSupported;
            case "slang": return slangSupported;
            default: return false;
        }
    }
    static isTextDocumentSupported(textDocument: vscode.TextDocument): boolean {
        return this.isUriSupported(textDocument.uri) && this.isEnabledLangId(textDocument.languageId);
    }
    static isUriSupported(uri: vscode.Uri): boolean {
        // On web test, vscode uses custom uri scheme
        return uri.scheme == "file" || ShaderLanguageClient.isWebTest;
    }
    static getTraceLevel(): Trace {
        let levelString = vscode.workspace.getConfiguration("shader-validator").get<string>("trace.server")!;
        return Trace.fromString(levelString);
    }

    private async createLanguageClient(context: vscode.ExtensionContext): Promise<LanguageClient | null> {
        // Create validator
        // Web does not support child process, use wasi instead.
        if (this.serverVersion.platform === ServerPlatform.wasi) {
            return this.createLanguageClientWASI(context);
        } else {
            return this.createLanguageClientStandard(context);
        }
    }
    private getClientOption() {
        // Pass languages that should be enabled to server.
        let documentSelector = [];
        for (var langId of ShaderLanguageClient.getSupportedLangId()) {
            if (ShaderLanguageClient.isEnabledLangId(langId)) {
                documentSelector.push({ 
                    language: langId,
                    // shader-language-server does not support non file scheme (this include untitled file scheme.)
                    // On web test, custom scheme are used (vscode-test-web), so ignore in test.
                    scheme: ShaderLanguageClient.isWebTest ? undefined : 'file',
                });
            }
        }
        const clientOptions: LanguageClientOptions = {
            // Register the server for shader documents
            documentSelector: documentSelector,
            outputChannel: this.channel ? this.channel : undefined,
            traceOutputChannel: this.channel ? this.channel : undefined,
            middleware: getMiddleware(),
            uriConverters: this.serverVersion.platform === ServerPlatform.wasi ? createUriConverters() : undefined,
            errorHandler: this.errorHandler
        };
        return clientOptions;
    }
    private getServerArg(): string[] {
        let commonArgs = [
            "--config",
            getConfigurationAsString()
        ];
        // Add languages support for server.
        const supportedLangIds = ShaderLanguageClient.getSupportedLangId();
        let hasAtLeastOneLangEnabled = false;
        for (let supportedLangId of supportedLangIds) {
            if (ShaderLanguageClient.isEnabledLangId(supportedLangId)) {
                hasAtLeastOneLangEnabled = true;
                commonArgs.push("--" + supportedLangId);
            }
        }
        if (!hasAtLeastOneLangEnabled) {
            vscode.window.showWarningMessage("No language enabled for shader-language-server. Server will still start.");
        }
        return commonArgs;
    }
    private getServerEnv() {
        const trace = vscode.workspace.getConfiguration("shader-validator").get<string>("trace.server");
        const defaultEnv = {
            // https://github.com/rust-lang/rust/issues/117440
            //"RUST_MIN_STACK": "65535", // eslint-disable-line @typescript-eslint/naming-convention
        };
        const env = (trace === "verbose") ? {
            ...defaultEnv,
            "RUST_BACKTRACE": "full", // eslint-disable-line 
            "RUST_LOG": "shader_language_server=trace,shader_sense=trace", // eslint-disable-line @typescript-eslint/naming-convention
        } : (trace === "messages") ? {
            ...defaultEnv,
            "RUST_BACKTRACE": "1", // eslint-disable-line 
            "RUST_LOG": "shader_language_server=info,shader_sense=info", // eslint-disable-line @typescript-eslint/naming-convention
        } : defaultEnv;
        return env;
    }
    private async createLanguageClientStandard(context: vscode.ExtensionContext) : Promise<LanguageClient | null> {
        console.info(`Executing server ${this.serverVersion.path} with working directory ${this.serverVersion.cwd}`);
        const serverOptions: ServerOptions = {
            command: this.serverVersion.path.fsPath, 
            transport: TransportKind.stdio,
            args: this.getServerArg(),
            options: {
                cwd: this.serverVersion.cwd.fsPath,
                env: this.getServerEnv(),
            }
        };
        const clientOptions = this.getClientOption();
        let client = new LanguageClient(
            'shader-validator',
            getChannelName(),
            serverOptions,
            clientOptions,
            context.extensionMode === vscode.ExtensionMode.Development 
        );

        // Start the client. This will also launch the server.
        return await client.start().then(_ => {
            if (client.isRunning()) {
                return client;
            } else {
                return null;
            }
        }, async e => {
            await client.dispose().catch(_ => {});
            console.error("Failed to start server: " + e);
            return null;
        });
    }
    private async createLanguageClientWASI(context: vscode.ExtensionContext) : Promise<LanguageClient | null> {
        // Request user to install the WASI runner if not installed.
        const msWasmWasiCoreName = 'ms-vscode.wasm-wasi-core';
        const msWasmWasiCore = vscode.extensions.getExtension(msWasmWasiCoreName);
        if (msWasmWasiCore === undefined) {
            const message = 'It is required to install Microsoft WASM WASI core extension for running the shader validator server on wasi. Do you want to install it now?';
            const choice = await vscode.window.showInformationMessage(message, 'Install', 'Not now');
            if (choice === 'Install') {
                // Wait for extension to be correctly installed.
                let installed = await vscode.window.withProgress({ location: vscode.ProgressLocation.Notification },
                    (progress) => {
                        progress.report({ message: "Installing Microsoft WASM wasi core extension" });
                        return vscode.commands.executeCommand("workbench.extensions.installExtension", msWasmWasiCoreName);
                    },
                ).then(_success => {
                    console.assert(vscode.extensions.getExtension(msWasmWasiCoreName) !== undefined, "Failed to load WASM wasi core.");
                    vscode.window.showInformationMessage("Microsoft WASM wasi core extension installed with success !");
                    return true;
                }, failure => {
                    console.error("Failed to install ms-vscode.wasm-wasi-core: ", failure);
                    vscode.window.showErrorMessage(`Failed to install Microsoft WASM wasi core. You will have to install ms-vscode.wasm-wasi-core yourself through the extensions tab.`);
                    return false;
                });
                if (!installed) {
                    return null; // Extension dependency failed to install.
                }
            } else {
                vscode.window.showErrorMessage("Extension shader-validator failed to install dependencies. It will not launch the shader language server.");
                return null; // Extension failed to launch.
            }
        }

        // Load the WASM API
        const wasm: Wasm = await Wasm.load();

        // Load the WASM module. It is stored alongside the extension's JS code.
        // So we can use VS Code's file system API to load it. Makes it
        // independent of whether the code runs in the desktop or the web.
        const serverOptions: ServerOptions = async () => {
            const trace = vscode.workspace.getConfiguration("shader-validator").get<string>("trace.server");
            // Create virtual file systems to access workspaces from wasi app
            const mountPoints: MountPointDescriptor[] = [
                { kind: 'workspaceFolder'}, // Workspaces
            ];
            console.info(`Executing wasi server ${this.serverVersion.path}`);
            const bits = await vscode.workspace.fs.readFile(this.serverVersion.path);
            const bytes: ArrayBuffer = new Uint8Array(bits).buffer;
            const module = await WebAssembly.compile(bytes);

            const options : ProcessOptions = {
                stdio: createStdioOptions(),
                env: this.getServerEnv(),
                args: this.getServerArg(),
                mountPoints: mountPoints,
                trace: trace === "verbose" || trace === "messages",
            };
            // Memory options required by wasm32-wasip1-threads target
            // Must match --initial-memory & --max-memory link args of shader-sense .cargo/config.toml (in 64KB pages).
            // glslang has a huge memory footprint due to pools and throws bad_alloc with less than that.
            const memory : WebAssembly.MemoryDescriptor = {
                initial: 200,
                maximum: 4096,
                shared: true
            };

            // Create a WASM process.
            const wasmProcess = await wasm.createProcess('shader-validator', module, memory, options);
            
            // Hook stderr to the output channel if trace enabled.
            if (trace === "verbose" || trace === "messages") {
                const decoder = new TextDecoder('utf-8');
                wasmProcess.stderr!.onData(data => {
                    const text = decoder.decode(data);
                    console.log("Received error:", text);
                    this.channel?.appendLine("[shader-language-server::error]" + text.trim());
                });
                wasmProcess.stdout!.onData(data => {
                    const text = decoder.decode(data);
                    console.log("Received data:", text);
                    this.channel?.appendLine("[shader-language-server::data]" + text.trim());
                });
            }
            return startServer(wasmProcess);
        };

        // Now we start client
        const clientOptions = this.getClientOption();

        let client = new LanguageClient(
            'shader-validator',
            getChannelName(),
            serverOptions,
            clientOptions,
            context.extensionMode === vscode.ExtensionMode.Development 
        );
        
        // Start the client. This will also launch the server
        return await client.start().then(_ => {
            if (client.isRunning()) {
                return client;
            } else {
                return null;
            }
        }, async e => {
            await client.dispose().catch(_ => {});
            console.error("Failed to start server: " + e);
            return null;
        });
    }

}