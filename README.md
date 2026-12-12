# Shader validator

[![Discord](https://img.shields.io/badge/Discord-Join%20us-5865F2?logo=discord&logoColor=white)](https://discord.gg/ZMuYD9wnBW)
[![Rust](https://img.shields.io/badge/Rust-%23000000.svg?e&logo=rust&logoColor=white)](https://www.rust-lang.org/)
[![extension issues](https://img.shields.io/github/issues/antaalt/shader-validator.svg?label=extension%20issues)](https://github.com/antaalt/shader-validator/issues)
[![server issues](https://img.shields.io/github/issues/antaalt/shader-sense.svg?label=server%20issues)](https://github.com/antaalt/shader-sense/issues)
[![vsmarketplace](https://img.shields.io/visual-studio-marketplace/v/antaalt.shader-validator?color=blue&label=vscode%20marketplace)](https://marketplace.visualstudio.com/items?itemName=antaalt.shader-validator)
[![openVSX registry](https://img.shields.io/open-vsx/v/antaalt/shader-validator?color=purple)](https://open-vsx.org/extension/antaalt/shader-validator)

[shader-validator](https://marketplace.visualstudio.com/items?itemName=antaalt.shader-validator) provides syntax highlighting, real-time, compiler-accurate diagnostics & symbol providers for **HLSL** / **GLSL** / **WGSL** shaders, with nothing to install. It is mostly intended for big production shader codebases (working with Unreal Engine, Bevy and wgpu, Vulkan...), providing features such as [region selection](#regions) and a [shader variant](#variants) entry point selection for quickly switching between entry point contexts with decent performance. This also makes it reliable for small shader codebases. It works out of the box and also runs on [vscode.dev](https://vscode.dev) with a few limitations (see below).

## Features

This extension is using [shader-language-server](https://github.com/antaalt/shader-sense/tree/main/shader-language-server) under the hood, a shader language server written in Rust that lints shaders using common validator APIs & parses symbols for code inspection.

Currently, it supports the following features and languages:

-   **[Syntax Highlighting](#syntax-highlighting)**: Improved syntax highlighting for code.
-   **[Diagnostic](#diagnostics)**: Highlight errors & warnings as you type.
-   **[Goto](#goto)**: Go to a symbol definition.
-   **[Completion](#autocompletion)**: Suggest completion items.
-   **[Hover](#hover)**: Add tooltip when hovering symbols.
-   **[Signature](#signature)**: Provide signatures when completing a function.
-   **[Formatting](#formatting)**: Format shader code.
-   **[Inlay hints](#inlay-hints)**: Add hints to function calls.
-   **[Variant](#variants)**: Define multiple shader variant entry points & quickly switch between them. 
-   **[Regions](#regions)**: Detect regions made inactive by the preprocessor and grey them out.
-   **[Dependencies](#dependencies)**: Inspect the tree of files included by the current shader.

|Language  |Syntax Highlighting|Diagnostics |User symbols |Built-in symbols|Regions|Format|
|----------|-------------------|------------|-------------|----------------|-------|------|
|GLSL      |✅                 |✅(glslang)|✅           |✅             |✅     |✅   |
|HLSL      |✅                 |✅(DXC)    |✅           |✅             |✅     |✅   |
|WGSL/WESL |✅                 |✅(Naga)   |✅           |✅             |✅     |✅   |

### Syntax highlighting

This extension provides better syntax highlighting for HLSL, GLSL & WGSL/WESL than the built-in one in VS Code.

![syntax-highlighting](res/doc/syntax-highlighting.png)

### Diagnostics

You can diagnose your code in real time through this extension:

-   GLSL relies on Glslang.
-   HLSL relies on DirectX shader compiler on desktop, Glslang on the web (see below).
-   WGSL relies on Naga and supports WESL syntax and imports as well.

![diagnostic](res/doc/diagnostic.png)

### Autocompletion

The extension will suggest you symbols from your file and intrinsics as you type.

![completion](res/doc/completion.png)

### Signature

View available signatures for your function as you type it.

![signature](res/doc/signature.png)

### Hover

View information about a symbol by hovering it.

![hover](res/doc/hover.png)

### Goto

Go to a symbol's definition by clicking on it.

![goto](res/doc/goto.png)

### Formatting

Format your code using clang-format, configurable with .clang-format. clang-format need to be available in path.

### Inlay hints

Add inlay hints to your function calls. 

![inlay-hints](res/doc/inlay-hints.png)

> You can disable this in settings.json (default pressed is Ctrl+Alt)
> ```json 
> "editor.inlayHints.enabled": "on"
> "editor.inlayHints.enabled": "onUnlessPressed"
> "editor.inlayHints.enabled": "off"
> "editor.inlayHints.enabled": "offUnlessPressed"
> ```

### Variants

Swap shader variant on the fly to change entry point & macro definition. This allows you to define variants and easily switch between them, affecting [regions](#regions) and [diagnostics](#diagnostics). For example when you have a lot of entry points in a single shader file, split using macros, or want to see the content of your dependencies with the context passed from your main entry point.

You can then access these variants directly from the dedicated window and then access them by clicking on them.

A neat feature for big shader codebases with lots of entry points everywhere!

You can add one with the dedicated window or using the command `shader-validator.addCurrentFileVariant`. It will also help DXC and glslang validate your file in a huge codebase where DXC takes a lot of time to validate using the lib profile. It is also the only way to specify a shader stage for a specific entry point. The auto stage will try to guess the stage from the filename or default to the fragment stage.

![shader-variant](res/doc/variants.png)

It is also possible to create a variant list from a JSON file and load it directly in the editor. It will need to follow the following structure:

```json
[
    {
        "uri":"file.hlsl",
        "variants": [
            {
                "name": "entryPoint",
                "stage": "vertex",
                "defines": {
                    "VARIANT_DEFINE": "1"
                },
                "includes": [
                    "my/include/path"
                ]
            }
        ]
    }
]
```

### Dependencies

Inspect the tree of files included by the currently opened shader from the dedicated window. It is resolved by the server, so it follows the include paths & defines of the active [variant](#variants) and only lists the includes that are actually compiled in.

Use the pin button in the view title to inspect the active [variant](#variants) file instead of the opened one. This keeps the view on the entry point that is actually compiled while you browse through its includes, rather than switching to each file you open.

The tree follows the active editor and refreshes as you type. Clicking an entry opens the file. A file that is already part of its own include chain is marked as `already included` and not expanded again.

![dependencies](res/doc/dependencies.png)

### Regions

Grey out inactive regions depending on currently declared preprocessor & filter symbols.

![inactive-regions](res/doc/inactive-regions.png)

### And much more

This extension also supports features such as document symbols, workspace symbols...

## Platform support

This extension is supported on every platform, but some limitations are to be expected on some:
-   Windows x86_64 / ARM: full feature set.
-   Linux x86_64: full feature set.
-   Mac & ARM Linux: Rely on the WASI version of the server, same as web, see web support for limitations.

## IDE support

This extension is based on a [language-server](https://github.com/antaalt/shader-sense/tree/main/shader-language-server) written in Rust and following the [LSP protocol](https://microsoft.github.io/language-server-protocol/). This client only works on VS Code, but the nice thing about a language server is that many other editors support this protocol! I personally don't have the time to implement and support a client for every IDE, but feel free to create a client for your favorite IDE using the language server.

## Web support

This extension runs on the web on [vscode.dev](https://vscode.dev/). It relies on the [WebAssembly Execution engine](https://marketplace.visualstudio.com/items?itemName=ms-vscode.wasm-wasi-core). Because of this restriction, we can't use DXC on the web as it does not compile to WASI, so we rely on glslang instead, which is more limited in linting (it only supports some basic features of SM 6.0, while DXC supports all newer shader models, currently up to 6.8).

## Contribute

Shader validator (and the [shader-language-server](https://github.com/antaalt/shader-sense/tree/main/shader-language-server) based on shader-sense behind it) is built and maintained by me in my spare time, with help from some greatly appreciated contributors. It's free and I want it to stay free.

If it saves you time on your shaders, you can support its development in a few different ways:

- ☕ **[Buy me a coffee on Ko-fi](https://ko-fi.com/antaalt)**: one-off or monthly
- ⭐ Star the repo or leave a review on the [VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=antaalt.shader-validator) / [OpenVSX](https://open-vsx.org/extension/antaalt/shader-validator)
- 🐛 Report bugs with a small shader that reproduces them. It helps a lot.
- 🔀 Submit pull request to improve features and contribute.
- 🧩 Improvements on third party library (tree-sitter, hassle-rs...) on which shader-sense is relying.

Thanks to everyone who has used, reported issues, and contributed so far !

## Questions and answers

### My shader entry point is hidden behind an inactive region and does not display symbols.

You can use a shader variant to declare the entry point and the necessary macros without having to pass through global defines which might impact global state. It will also speed up validation by setting a stage and entry point.

### Requests are really slow on big HLSL files

You can use a shader variant and specify an entry point to speed things up. By default the extension is using the dxc lib profile which is quite a heavy process with big files with a lot of includes. By setting an entry point along with a stage, it will speed up validation, but dxc might still have a hard time. Letting the server know where your code starts can help it cache everything in the right place!

### I am having an issue, how do I handle it?

If you encounter an issue with the extension, first you can check the server status by looking at the status bar below. If everything seems fine, you might want to check the log to see what is happening. You can simply click on the link in the status bar or go to the output tab of the terminal and use the scrolling menu to select Shader Language Server. Make sure you have set `shader-validator.trace.server` to verbose or messages at least.

## Credits

This extension is based on a heavily modified version of PolyMeilex [vscode-wgsl](https://github.com/PolyMeilex/vscode-wgsl)