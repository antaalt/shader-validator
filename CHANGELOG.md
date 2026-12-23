# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [unreleased]

## [2.1.1] - 2026-12-23

### Fixed

- Members of HLSL `ConstantBuffer<T>` and `TextureBuffer<T>` were not resolved for hover, go to definition and completion.
- Structs declared with a macro standing for the `struct` keyword (`#define SHADER_STRUCT struct`) were not recognized in HLSL and GLSL. This requires the `shader-validator.experimentalMacroExpansion` setting.
- Go to definition on an enum value opened the current file instead of the included file declaring the enum.
- Server crash when resolving a value of an intrinsic enum, such as `RAY_FLAG::RAY_FLAG_NONE`.
- Completion of enum values displayed the name of the current file instead of the file declaring the enum.

### Changed

- Using [shader-language-server v2.1.1](https://github.com/antaalt/shader-sense/releases/tag/v2.1.1).

## [2.1.0] - 2026-12-08

### Added

- New command `shader-validator.addVariantFromPosition`, also available from the editor context menu. It adds a variant for the function under the cursor, with the defines required to make that code active. If no function encloses the cursor, you are asked for an entry point.

### Fixed

- Go to definition returned the same location several times.
- HLSL includes using angle brackets (`#include <file.hlsl>`) were not recognized when looking up the word under the cursor.

### Changed

- Using [shader-language-server v2.1.0](https://github.com/antaalt/shader-sense/releases/tag/v2.1.0) with the new `textDocument/requiredDefines` request and a few fixes.
- Improved Marketplace listing: clearer display name and description, Linters and Formatters categories, more search keywords, and a reworked README.

## [2.0.0] - 2026-11-26

The extension now has full WGSL support through WESL, and the variant and dependency views are easier to use.

### Added

- WESL support, with `.wesl` files, syntax highlighting for imports and WESL attributes, and import resolution.
- New settings for resolving WESL imports `shader-validator.wgsl.packageRoot` and `shader-validator.wgsl.packages`.
- New setting `shader-validator.hlsl.preamble` to add a preamble to all HLSL files.
- Disassembly of compilation results, with new commands `shader-validator.disassembleMenu` and `shader-validator.compileAndDisassembleActiveEditor`. SPIR-V and DXIL now have their own language with syntax highlighting.
- Filter for the dependency view.
- Reveal button for the current file in the dependency and variant views.
- Ability to pin the current variant in the dependency view.
- Variants can be viewed as a tree when there are many of them, with a collapse all button.
- Prompt to add a variant when adding a new file, and the new variant is revealed in the view.
- Nightly release.

### Fixed

- Crash when loading the editor because the variant database URI failed to parse.
- URI comparison failing when the drive letter case differs.
- Dependency tree was updated when focusing the terminal or other panes.
- Timeout when adding a file that already has a variant, because the extension prompted to add a variant anyway.
- Crash in WASI caused by glslang's larger memory footprint (bad alloc). The memory option now matches the new WASI server.
- HLSL directives were not highlighted when they contained spaces, and a comment at the end of a preprocessor directive broke highlighting.
- Syntax highlighting for macros defined with empty parentheses, and types now take priority over function calls.
- Crash at startup when debugging the extension with F5, and broken source maps and breakpoints due to a webpack path issue.

### Changed

- Using [shader-language-server v2.0.0](https://github.com/antaalt/shader-sense/releases/tag/v2.0.0) with WESL support, disassembly, preambles for all languages, and various fixes.
- Renamed URL to URI across the extension to match the server protocol. Variant change notifications now pass a URI instead of a file path.

## [1.6.0] - 2026-09-20

### Added

- New dependency tree view listing the files included by the current shader, as resolved by the server.
- New settings for overriding GLSL profile and version `shader-validator.glsl.version.profile` and `shader-validator.glsl.version.version`.
- Update all dependencies of variant using dependencyTree request on variant change.

### Fixed

- Check for uri scheme.
- Entry point was decorating all files instead of only variant file.

### Changed

- Web test in ci splitted from main task to speed up ci.
- Ask user to install wasm runner only when creating wasi server.
- Using [shader-language-server v1.6.2](https://github.com/antaalt/shader-sense/releases/tag/v1.6.2) with dependency tree request and few fixes.

## [1.5.0] - 2026-09-07

### Added

- New UI to request compilation result from server. User can now save result of compilation. Return spirv or dxil depending on shader type.

### Fixed

- Extension should now work correctly in web browser as it was failing initialization when no workspace are opened.
- Fix issues on the web with variant database parsing failing.

### Changed

- Using [shader-language-server v1.5.0](https://github.com/antaalt/shader-sense/releases/tag/v1.5.0) with compilation result and few fixes.

## [1.4.4] - 2026-08-14

### Added

- New setting `shader-validator.validateConfig` to control setting validation (enabled by default)
- Disallow editing shader variant database as it may trigger weird behavior and sync issues.
- Variant database are now watched for change. This make refresh button deprecated, keeping for solving potential watch issues.

### Changed

- Using [shader-language-server v1.4.3](https://github.com/antaalt/shader-sense/releases/tag/v1.4.3) with some fix concerning configuration.

## [1.4.3] - 2026-08-03

### Fixed

- Path remapping setting was not correctly setup.
- Support for WebGL with newly added field `None` in `shader-validator.glsl.targetClient` and `shader-validator.glsl.spirvVersion`

### Changed

- Using [shader-language-server v1.4.2](https://github.com/antaalt/shader-sense/releases/tag/v1.4.2) with some fix concerning configuration.

## [1.4.2] - 2026-07-15

### Fixed

- Adding a new file to variant window was not refreshing the tree view, and was requiring a refresh.
- Same for adding a variant via command line.
- Some invalid check were avoiding the possibilty to use auto stage as it was considered not valid
- Small fix in readme.


## [1.4.1] - 2026-07-10

### Fixed

- Settings where not resolved at startup, which might end up with invalid config.
- Preamble path was not resolved.
- Server current working directory is now setup at first workspace folder, which should solve most relative path issues.

### Changed

- Using [shader-language-server v1.4.1](https://github.com/antaalt/shader-sense/releases/tag/v1.4.1) with some fix for preamble mostly.

## [1.4.0] - 2026-07-04

### Added

- Ability to load variant config file as JSON and use its content as variant.

### Changed

- Rework variant window to be more reactive.
- Renamed experimental option `dependencyContextDiagnostics` to `automaticVariantDiscovery`. Should be more reliable with new server.
- Using [shader-language-server v1.4.0](https://github.com/antaalt/shader-sense/releases/tag/v1.4.0) with some fix and improvements on automatic variant discovery aswell as preamble.

## [1.3.3] - 2026-05-24

### Added

- New option for automatically discovery of main file. WIP and experimental.

### Changed

- Using [shader-language-server v1.3.2](https://github.com/antaalt/shader-sense/releases/tag/v1.3.2) with some fix and improvements on macro.
- serverPath and pathRemapping settings can now use vscode builtin variables such as workspaceFolder.

### 

## [1.3.2] - 2026-04-12

### Added

- Use native server on arm windows instead of wasi.

### Changed

- Using [shader-language-server v1.3.1](https://github.com/antaalt/shader-sense/releases/tag/v1.3.1) with some minor bug fixes.

## [1.3.1] - 2026-02-14

### Fixed

- Deployment issue on previous version 1.3.0 caused the servers to have only the correct version on windows and failing completly on Linux and MacOS, aswell as a wrong version on WASI.

## [1.3.0] - 2026-01-31

### Added

- New setting `shader-validator.glsl.preamble` for adding a preamble file for glsl shaders

### Fixed

- Syntax highlighting with inside quote now render properly.
- Start button when server stopped was erroring with command not found.

### Changed

- Using [shader-language-server v1.3.0](https://github.com/antaalt/shader-sense/releases/tag/v1.3.0) with some changes.

## [1.2.2] - 2025-11-24

### Changed

- Using [shader-language-server v1.2.2](https://github.com/antaalt/shader-sense/releases/tag/v1.2.2) with some minor bug fixes.

## [1.2.1] - 2025-11-23

### Added

- User can request the wasi server instead of the desktop server.

### Changed

- Using [shader-language-server v1.2.1](https://github.com/antaalt/shader-sense/releases/tag/v1.2.1) with some minor bug fixes.

## [1.2.0] - 2025-10-04

### Changed

- Server current working directory is now set to the path of the first workspace, which should help finding relative include & such.
- Hide log in WASI if trace is not enabled.
- Using [shader-language-server v1.2.0](https://github.com/antaalt/shader-sense/releases/tag/v1.2.0) with improvements on config and documentation.

### Added

- New setting to define macro per shader stage.
- Ability to disable a specific shader language handling for the server to coexist with some other extension or free up some wasted memory.

### Fixed

- Improved startup time which was impacted by multiple execSync for checking server version.
- Improved HLSL syntax highlighting for attributes.
- When trying to display logs, ask to enable them for convenience.
- Fixed an issue when vscode is trying to install the wasi runner and fail, which does not display error and load to infinity.


## [1.1.0] - 2025-08-31

### Changed

- When server crash, it now notifies the status bar and can be restarted from here.
- Using [shader-language-server v1.1.0](https://github.com/antaalt/shader-sense/releases/tag/v1.1.0) with improvements for variant, performances and bug fixes.

### Added

- New bottom status sidebar in UI to check and control server status
- New commands for starting / restarting / stopping server and accessing logs.
- New setting to disable variant symbol update on change as it trigger a save and may be invasive.

### Fixed

- Fixed server manual restart to correctly dispose output channel and server.
- Fixed enum highlighting which was incorrect in HLSL.

## [1.0.0] - 2025-08-25

### Changed

- There can be only one variant selected for all files now to prevent issues and conflict server side.
- Open macro & include popup as soon as we add it.
- Send config to server as soon as its created to increase startup speed.
- Using [shader-language-server v1.0.0](https://github.com/antaalt/shader-sense/releases/tag/v1.0.0) with improvements for variant, performances and bug fixes.

### Added

- Adding an include or macro will now directly prompt for values instead of creating one with default.
- Adding an entry point will now directly prompt for entry point and stage aswell.
- Added a command to add entry point directly from palette `shader-validator.addCurrentFileVariant`

### Fixed

- Fixed variant incorrectly updated

## [0.7.0] - 2025-08-03

### Added

- Support for `${workspaceFolder}` `${env:XXX}` `${userHome}` in configuration aswell as in variants. This let user pass workspace relative path in configuration.
- Setting `shader-validator.hlsl.spirv` for removing SPIRV warning.
- Changelog file.

### Changed

- Using [shader-language-server v0.8.2](https://github.com/antaalt/shader-sense/releases/tag/v0.8.2), which bring some interesting improvements such as structure completion, improvements on DXC validation aswell as various fixes & improvements. See more on release page.

## [0.6.5] - 2025-07-22

### Changed

- Using [shader-language-server v0.7.0](https://github.com/antaalt/shader-sense/releases/tag/v0.7.0) with performances improvements and bug fixes.


## [0.6.4] - 2025-06-09

### Fixed
- Fix an issue preventing the server to start on desktop wasi platform (macos, arm & other non-dxc compatible platforms)

## [0.6.3] - 2025-06-06

### Fixed
- Fix error on web version of vscode because of a call to fs.existsSync.

## [0.6.2] - 2025-06-06

### Added

- Improved error message
- Check server version

### Changed

- Using [shader-language-server v0.6.2](https://github.com/antaalt/shader-sense/releases/tag/v0.6.2) with small improvements and bug fixes.

### Fixed

- Fixed README missing `shader-validator.serverPath` setting

## [0.6.1] - 2025-05-12

### Added

- Setting `shader-validator.serverPath` for using a customly built server.

### Changed

- Using [shader-language-server v0.6.1](https://github.com/antaalt/shader-sense/releases/tag/v0.6.1) which should fix the server on unsupported architecture (such as ARM) by relying on the WASI version instead.


## [0.6.0] - 2025-05-03

### Fixed

- Some fixes & improvement to HLSL syntax highlighting.
- Improved logging for profiling.
- Custom error handler.
- Fixed variant serialisation not saving last checkbox tick
- When file not open, do not fail to find a variant, open it and defer the goto instead.
- Fix an error when opening a variant with first line empty triggering an error.

### Changed

- Using [shader-language-server v0.6.0](https://github.com/antaalt/shader-sense/releases/tag/v0.6.0) which bring improvements to the shader variant system.

## [0.5.5] - 2025-04-04

### Changed

- Using [shader-language-server v0.5.5](https://github.com/antaalt/shader-sense/releases/tag/v0.5.5) which bring inlay hint & constructor completion aswell as some small improvements.

## [0.5.4] - 2025-03-26

### Changed

- Using [shader-language-server v0.5.4](https://github.com/antaalt/shader-sense/releases/tag/v0.5.4) which hid symbol diagnostic behind a setting `shader-validator.symbolDiagnostics`

## [0.5.3] - 2025-03-23

### Changed

- Using [shader-language-server v0.5.3](https://github.com/antaalt/shader-sense/releases/tag/v0.5.3) with various fixes for performances and bug fixes.

## [0.5.2] - 2025-03-09

### Changed

- Using [shader-language-server v0.5.2](https://github.com/antaalt/shader-sense/releases/tag/v0.5.2) with various fixes for UTF8 encoding.

## [0.5.1] - 2025-03-04

### Changed

- Using [shader-language-server v0.5.1](https://github.com/antaalt/shader-sense/releases/tag/v0.5.1) with GLSL improvements & fixes to be on par with HLSL.

## [0.5.0] - 2025-03-01

### Fixed

- HLSL syntax highlighting improved
- Variant window, which let you add custom entry point to your shaders.

### Changed

- Using [shader-language-server v0.5.0](https://github.com/antaalt/shader-sense/releases/tag/v0.5.0) which bring changes with inactive region detection, workspace symbols, document symbols, and more.

## [0.4.2] - 2025-01-03

### Changed

- Using [shader-language-server v0.4.2](https://github.com/antaalt/shader-sense/releases/tag/v0.4.2) which bring DXC on Linux and debug command. 

## [0.4.1] - 2024-12-20

### Changed

- Using [shader-language-server v0.4.1](https://github.com/antaalt/shader-sense/releases/tag/v0.4.1) which bring some fixes.

## [0.4.0] - 2024-11-23

### Added

- Icons for HLSL / GLSL / WGSL

### Fixed
- Fix command validateFile that crashed. Now simply display a useless message. 

### Changed

- Using [shader-language-server v0.4.0](https://github.com/antaalt/shader-sense/releases/tag/v0.4.0) which is now using tree-sitter for symbol querying, and will be way more stable.

## [0.3.0] - 2024-09-30

### Added
- Setting `shader-validator.hlsl.version` for HLSL version
- Setting `shader-validator.hlsl.enable16bitTypes` for 16 bit type support

### Changed

- Using [shader-language-server v0.3.0](https://github.com/antaalt/shader-sense/releases/tag/v0.3.0) which add HLSL improvements & improve user experience.

## [0.2.4] - 2024-09-23

### Added
- Setting `shader-validator.hlsl.shaderModel`
- Setting `shader-validator.glsl.targetClient`
- Setting `shader-validator.glsl.spirvVersion`

### Changed

- Using [shader-language-server v0.2.4](https://github.com/antaalt/shader-sense/releases/tag/v0.2.4) which add HLSL and GLSL parameters.

## [0.2.3] - 2024-09-22

### Changed

- Using [shader-language-server v0.2.3](https://github.com/antaalt/shader-sense/releases/tag/v0.2.3) which fix a hanging on web via the WASI .

## [0.2.2] - 2024-09-22

### Changed

- Using [shader-language-server v0.2.2](https://github.com/antaalt/shader-sense/releases/tag/v0.2.2) which fix a crash of relative path on WASI & some other fixes.

## [0.2.1] - 2024-09-21

### Changed

- Using [shader-language-server v0.2.1](https://github.com/antaalt/shader-sense/releases/tag/v0.2.1) which fix a crash because of relative path conversion.


## [0.2.0] - 2024-09-07

### Changed

- Using [shader-language-server v0.2.0](https://github.com/antaalt/shader-sense/releases/tag/v0.2.0) which add scope detection.


## [0.1.3] - 2024-08-28

### Fixed
- Fixed CI issue that package the wrong server version.
- Ensure correct server version is picked.

### Changed

- Using [shader-language-server v0.1.3](https://github.com/antaalt/shader-sense/releases/tag/v0.1.3) which is now correctly picked.


## [0.1.2] - 2024-08-27

### Changed

- Using [shader-language-server v0.1.2](https://github.com/antaalt/shader-sense/releases/tag/v0.1.2) which fixes a server crash due to relative include.


## [0.1.1] - 2024-08-26

### Changed

- Using [shader-language-server v0.1.1](https://github.com/antaalt/shader-sense/releases/tag/v0.1.1) which fixes a server crash on code completion.


## [0.1.0] - 2024-08-25

### Added

- Extension is now a LSP client.
- Autocompletion
- Signature helper
- Hover
- Go to definition

### Changed

- Using [shader-language-server v0.1.0](https://github.com/antaalt/shader-sense/releases/tag/v0.1.0) which is now based on the [LSP protocol](https://microsoft.github.io/language-server-protocol/) which allow this server to be used by any client following this protocol.


## [0.0.5] - 2024-08-03

### Fixed

- Fix the web version of the linter. Some issues prevented it to work correctly which are now fixed.

### Changed

- Using [shader-language-server v0.0.5](https://github.com/antaalt/shader-sense/releases/tag/v0.0.5) which is now based on the [LSP protocol](https://microsoft.github.io/language-server-protocol/) which allow this server to be used by any client following this protocol.

## [0.0.4] - 2024-07-29

### Changed

- Using [shader-language-server v0.0.4](https://github.com/antaalt/shader-sense/releases/tag/v0.0.4) which fixes some web issues.

## [0.0.3] - 2024-07-21

### Added

- Bundle the extension and make it runnable on the web. The web version is not working already as some dependencies are in pre-release.

## [0.0.2] - 2024-07-20

### Changed

- Using [shader-language-server v0.0.3](https://github.com/antaalt/shader-sense/releases/tag/v0.0.3) which bring fixes & improvements for GLSLang which now support includes & macros aswell as column errors.


## [0.0.1] - 2024-07-14

Initial release of this extension using [shader-language-server v0.0.1](https://github.com/antaalt/shader-sense/releases/tag/v0.0.1)


<!-- Below are link for above changelog titles-->
[unreleased]: https://github.com/antaalt/shader-validator/compare/v2.1.1...HEAD
[2.1.1]: https://github.com/antaalt/shader-validator/compare/v2.1.0...v2.1.1
[2.1.0]: https://github.com/antaalt/shader-validator/compare/v2.0.0...v2.1.0
[2.0.0]: https://github.com/antaalt/shader-validator/compare/v1.6.0...v2.0.0
[1.6.0]: https://github.com/antaalt/shader-validator/compare/v1.5.0...v1.6.0
[1.5.0]: https://github.com/antaalt/shader-validator/compare/v1.4.4...v1.5.0
[1.4.4]: https://github.com/antaalt/shader-validator/compare/v1.4.3...v1.4.4
[1.4.3]: https://github.com/antaalt/shader-validator/compare/v1.4.2...v1.4.3
[1.4.2]: https://github.com/antaalt/shader-validator/compare/v1.4.1...v1.4.2
[1.4.1]: https://github.com/antaalt/shader-validator/compare/v1.4.0...v1.4.1
[1.4.0]: https://github.com/antaalt/shader-validator/compare/v1.3.3...v1.4.0
[1.3.3]: https://github.com/antaalt/shader-validator/compare/v1.3.2...v1.3.3
[1.3.2]: https://github.com/antaalt/shader-validator/compare/v1.3.1...v1.3.2
[1.3.1]: https://github.com/antaalt/shader-validator/compare/v1.3.0...v1.3.1
[1.3.0]: https://github.com/antaalt/shader-validator/compare/v1.2.2...v1.3.0
[1.2.2]: https://github.com/antaalt/shader-validator/compare/v1.2.1...v1.2.2
[1.2.1]: https://github.com/antaalt/shader-validator/compare/v1.2.0...v1.2.1
[1.2.0]: https://github.com/antaalt/shader-validator/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/antaalt/shader-validator/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/antaalt/shader-validator/compare/v0.7.0...v1.0.0
[0.7.0]: https://github.com/antaalt/shader-validator/compare/v0.6.5...v0.7.0
[0.6.5]: https://github.com/antaalt/shader-validator/compare/v0.6.4...v0.6.5
[0.6.4]: https://github.com/antaalt/shader-validator/compare/v0.6.3...v0.6.4
[0.6.3]: https://github.com/antaalt/shader-validator/compare/v0.6.2...v0.6.3
[0.6.2]: https://github.com/antaalt/shader-validator/compare/v0.6.1...v0.6.2
[0.6.1]: https://github.com/antaalt/shader-validator/compare/v0.6.0...v0.6.1
[0.6.0]: https://github.com/antaalt/shader-validator/compare/v0.5.5...v0.6.0
[0.5.5]: https://github.com/antaalt/shader-validator/compare/v0.5.4...v0.5.5
[0.5.4]: https://github.com/antaalt/shader-validator/compare/v0.5.3...v0.5.4
[0.5.3]: https://github.com/antaalt/shader-validator/compare/v0.5.2...v0.5.3
[0.5.2]: https://github.com/antaalt/shader-validator/compare/v0.5.1...v0.5.2
[0.5.1]: https://github.com/antaalt/shader-validator/compare/v0.5.0...v0.5.1
[0.5.0]: https://github.com/antaalt/shader-validator/compare/v0.4.2...v0.5.0
[0.4.2]: https://github.com/antaalt/shader-validator/compare/v0.4.1...v0.4.2
[0.4.1]: https://github.com/antaalt/shader-validator/compare/v0.4.0...v0.4.1
[0.4.0]: https://github.com/antaalt/shader-validator/compare/v0.3.0...v0.4.0
[0.3.0]: https://github.com/antaalt/shader-validator/compare/v0.2.4...v0.3.0
[0.2.4]: https://github.com/antaalt/shader-validator/compare/v0.2.3...v0.2.4
[0.2.3]: https://github.com/antaalt/shader-validator/compare/v0.2.2...v0.2.3
[0.2.2]: https://github.com/antaalt/shader-validator/compare/v0.2.1...v0.2.2
[0.2.1]: https://github.com/antaalt/shader-validator/compare/v0.2.0...v0.2.1
[0.2.0]: https://github.com/antaalt/shader-validator/compare/v0.1.3...v0.2.0
[0.1.3]: https://github.com/antaalt/shader-validator/compare/v0.1.2...v0.1.3
[0.1.2]: https://github.com/antaalt/shader-validator/compare/v0.1.1...v0.1.2
[0.1.1]: https://github.com/antaalt/shader-validator/compare/v0.1.0...v0.1.1
[0.1.0]: https://github.com/antaalt/shader-validator/compare/v0.0.4...v0.1.0
[0.0.4]: https://github.com/antaalt/shader-validator/compare/v0.0.3...v0.0.4
[0.0.3]: https://github.com/antaalt/shader-validator/compare/v0.0.2...v0.0.3
[0.0.2]: https://github.com/antaalt/shader-validator/compare/v0.0.1...v0.0.2
[0.0.1]: https://github.com/antaalt/shader-validator/releases/tag/v0.0.1