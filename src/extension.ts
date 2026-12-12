// The module 'vscode' contains the VS Code extensibility API
// Import the module and reference it with the alias vscode in your code below
import * as vscode from 'vscode';

import { ServerStatus, ShaderLanguageClient } from './client';
import { CompilationType, compileShaderRequest, CompileShaderResult, decodeCompileShaderData, dumpAstRequest, dumpDependencyRequest, getCompiledShaderExtension, getCompiledShaderLanguage } from './request';
import { ShaderVariantTreeDataProvider } from './view/variant/shaderVariantTreeView';
import { DidChangeConfigurationNotification, Trace } from 'vscode-languageclient';
import { ShaderStatusBar } from './view/status/shaderStatusBar';
import { ShaderDependencyTreeDataProvider } from './view/dependency/shaderDependencyTreeView';

export let sidebar: ShaderVariantTreeDataProvider;

// This method is called when your extension is activated
// Your extension is activated the very first time the command is executed
export async function activate(context: vscode.ExtensionContext)
{
    // Create language client
    const server = new ShaderLanguageClient(context);
    context.subscriptions.push(server);
    const serverStatus = await server.start(context, false);

    // Create sidebar
    sidebar = new ShaderVariantTreeDataProvider(context, server);
    context.subscriptions.push(sidebar);

    // Create dependency tree view
    let dependencyTree = new ShaderDependencyTreeDataProvider(context, server, sidebar);
    context.subscriptions.push(dependencyTree);

    // Create status bar
    let statusBar = new ShaderStatusBar(context, server);
    context.subscriptions.push(statusBar);

    // Subscribe commands
    context.subscriptions.push(vscode.commands.registerCommand("shader-validator.startServer", async (updateServerUsed: boolean) => {
        await server.start(context, updateServerUsed);
        statusBar.updateStatusBar();
        sidebar.onServerStart();
        dependencyTree.requestRefresh();
    }));
    context.subscriptions.push(vscode.commands.registerCommand("shader-validator.stopServer", async () => {
        await server.stop();
        statusBar.updateStatusBar();
        dependencyTree.requestRefresh();
    }));
    context.subscriptions.push(vscode.commands.registerCommand("shader-validator.restartServer", async () => {
        await server.restart(context);
        statusBar.updateStatusBar();
        sidebar.onServerStart();
        dependencyTree.requestRefresh();
    }));
    context.subscriptions.push(vscode.commands.registerCommand("shader-validator.showLogs", () => {
        const level = ShaderLanguageClient.getTraceLevel();
        if (level === Trace.Off) {
            vscode.window.showWarningMessage("Server logs are disabled. Do you want to enable them ? Server will restart.", "Yes", "No").then((value) => {
                if (value === "Yes") {
                    vscode.workspace.getConfiguration("shader-validator").update("trace.server", "messages", true);
                }
            });
        } else {
            server.showLogs();
        }
    }));
    context.subscriptions.push(vscode.commands.registerCommand("shader-validator.compileShader", async (uri: vscode.Uri, compilationType?: CompilationType, disassemble?: boolean) => {
        if (ShaderLanguageClient.isUriSupported(uri)) {
            if (server.getServerStatus() === ServerStatus.running) {
                try {
                    let compilationResult = await server.sendRequest(compileShaderRequest, {
                        uri: server.uriAsString(uri),
                        disassemble: disassemble,
                        compilationType: compilationType,
                    });
                    return compilationResult;
                } catch(error: any) {
                    const message = error instanceof Error ? error.message : `${error}`;
                    console.error("Failed to request compilation result: ", message);
                    return null;
                }
            } else {
                console.error("Trying to get compilation result but server is not running");
                return null;
            }
        } else {
            return null;
        }
    }));
    context.subscriptions.push(vscode.commands.registerCommand("shader-validator.compileAndSaveActiveEditor", async () => {
        const activeTextEditor = vscode.window.activeTextEditor;
        if (activeTextEditor && ShaderLanguageClient.isTextDocumentSupported(activeTextEditor.document)) {
            if (server.getServerStatus() === ServerStatus.running) {
                let compilationResult = (await vscode.commands.executeCommand(
                    'shader-validator.compileShader',
                    activeTextEditor.document.uri,
                    undefined, // CompilationType auto
                    false,
                )) as CompileShaderResult | null;
                if (compilationResult) {
                    console.info(compilationResult);
                    let saveLocation = await vscode.window.showSaveDialog({
                        title: 'Save compilation result',
                        saveLabel: "Save",
                        defaultUri: vscode.Uri.file(activeTextEditor.document.fileName + getCompiledShaderExtension(compilationResult)),
                    });
                    if (saveLocation) {
                        await vscode.workspace.fs.writeFile(saveLocation, decodeCompileShaderData(compilationResult.data, compilationResult.compilationType, false));
                        console.info('Save ', compilationResult.compilationType);
                    } else {
                        vscode.window.showErrorMessage("Failed to find a valid location to save compilation result.")
                    }
                } else {
                    vscode.window.showErrorMessage("Compilation returned empty blob. Check diagnostics and ensure there is a valid entry point set via shader variants.")
                }
            } else {
                vscode.window.showWarningMessage("Server is not running");
            }
        } else {
            server.log("No active file for getting compilation result.");
        }
    }));
    context.subscriptions.push(vscode.commands.registerCommand("shader-validator.compileAndDisassembleActiveEditor", async() => {
        const activeTextEditor = vscode.window.activeTextEditor;
        if (activeTextEditor && ShaderLanguageClient.isTextDocumentSupported(activeTextEditor.document)) {
            if (server.getServerStatus() === ServerStatus.running) {
                let compilationResult = (await vscode.commands.executeCommand(
                    'shader-validator.compileShader',
                    activeTextEditor.document.uri,
                    undefined, // CompilationType auto
                    true,
                )) as CompileShaderResult | null;
                if (compilationResult) {
                    console.info(compilationResult);
                    let document = await vscode.workspace.openTextDocument({
                        content: compilationResult.data,
                        language: getCompiledShaderLanguage(compilationResult)
                    });
                    await vscode.window.showTextDocument(document, { 
                        preview: true, 
                        viewColumn: vscode.ViewColumn.Active 
                    });
                } else {
                    vscode.window.showErrorMessage("Compilation returned empty blob. Check diagnostics and ensure there is a valid entry point set via shader variants.")
                }
            } else {
                vscode.window.showWarningMessage("Server is not running");
            }
        } else {
            server.log("No active file for getting compilation result.");
        }
    }))
    context.subscriptions.push(vscode.commands.registerCommand("shader-validator.dumpAst", () => {
        const activeTextEditor = vscode.window.activeTextEditor;
        if (activeTextEditor && ShaderLanguageClient.isTextDocumentSupported(activeTextEditor.document)) {
            if (server.getServerStatus() === ServerStatus.running) {
                server.sendRequest(dumpAstRequest, {
                    uri: server.uriAsString(activeTextEditor.document.uri)
                }).then((value: string | null) => {
                    console.info(value);
                    if (value) {
                        server.log(value);
                        server.showLogs();
                    } else {
                        server.log("No AST to dump");
                    }
                }, (reason: any) => {
                    server.log("Failed to get ast: " + reason);
                });
            } else {
                vscode.window.showWarningMessage("Server is not running");
            }
        } else {
            server.log("No active file for dumping ast");
        }
    }));
    context.subscriptions.push(vscode.commands.registerCommand("shader-validator.dumpDependency", () => {
        const activeTextEditor = vscode.window.activeTextEditor;
        if (activeTextEditor && ShaderLanguageClient.isTextDocumentSupported(activeTextEditor.document)) {
            if (server.getServerStatus() === ServerStatus.running) {
                server.sendRequest(dumpDependencyRequest, {
                    uri: server.uriAsString(activeTextEditor.document.uri)
                }).then((value: string | null) => {
                    console.info(value);
                    if (value) {
                        server.log(value);
                        server.showLogs();
                    } else {
                        server.log("No deps tree to dump");
                    }
                }, (reason: any) => {
                    server.log("Failed to get deps tree: " + reason);
                });
            } else {
                vscode.window.showWarningMessage("Server is not running");
            }
        } else {
            server.log("No active file for dumping deps tree");
        }
    }));
    context.subscriptions.push(
        vscode.workspace.onDidChangeConfiguration(async (event : vscode.ConfigurationChangeEvent) => {
            if (event.affectsConfiguration("shader-validator")) {
                let configurationRequiringAServerRestart = [
                    "shader-validator.trace.server",
                    "shader-validator.serverPath",
                    "shader-validator.slang.enabled",
                    "shader-validator.hlsl.enabled",
                    "shader-validator.glsl.enabled",
                    "shader-validator.wgsl.enabled",
                    "shader-validator.useWasiServer",
                ];
                let requiresRestart = false;
                for (let configuration of configurationRequiringAServerRestart) {
                    if (event.affectsConfiguration(configuration)) {
                        requiresRestart = true;
                        break;
                    }
                }
                if (requiresRestart) {
                    await server.restart(context);
                } else {
                    await server.sendNotification(DidChangeConfigurationNotification.type, {
                        settings: ""
                    });
                }
                // Include paths & defines are resolved by the server, they affect the dependency tree.
                dependencyTree.requestRefresh();
            }
        })
    );
}


// This method is called when your extension is deactivated
export function deactivate(context: vscode.ExtensionContext) {
    // Validator should self destruct thanks to vscode.Disposable
}