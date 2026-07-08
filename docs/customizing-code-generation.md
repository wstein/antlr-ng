# Creating an ANTLR Language Target

<span className="antlrng">antlr-ng</span> generates code by walking an internal model of your grammar and handing
it to a *target generator* — a plain TypeScript class that renders that model into source text for one target
language. There is no template file format to learn (StringTemplate is not used anymore): a target generator is
just code.

This page describes the interface a target generator implements and how to make <span className="antlrng">antlr-ng</span>
use it, so you can add support for a language that isn't built in (for example, Scala) without forking this
repository.

## The `ITargetGenerator` interface

A target generator implements `ITargetGenerator` (`src/codegen/ITargetGenerator.ts`), most conveniently by extending
the abstract `GeneratorBase` (`src/codegen/GeneratorBase.ts`), which supplies shared behavior (default character
escaping, string-literal rendering, and more) so your subclass only needs to fill in the target-specific parts.

Both are exported from the package root, so a separate package can build against them without reaching into this
repo's internals:

```ts
import { GeneratorBase, type ITargetGenerator } from "antlr-ng";
```

At minimum, a generator declares its identity:

```ts
export class ScalaTargetGenerator extends GeneratorBase {
    public readonly id = "generator.custom.scala";
    public readonly version = "1.0.0";

    // The name grammars use in `options { language = ...; }` — see "Selecting a target" below.
    public readonly language = "Scala";
    public readonly languageSpecifiers = ["scala"];

    public readonly codeFileExtension = ".scala";

    // ... implement the remaining abstract render*/get*FileName members.
}
```

Implementing all of `renderParserFile`, `renderLexerFile`, `renderListenerFile`, `renderVisitorFile`,
`renderTestFile`, the left-recursive-rule pre-rendering hooks, and the various file-name and escaping helpers is
the bulk of the work of adding a target — comparable in scope to writing a new backend for any other code generator.
The built-in generators under `src/default-target-generators/` (`TypeScriptTargetGenerator`, `CppTargetGenerator`,
`CSharpTargetGenerator`) are the best current reference for what a complete implementation looks like; that
directory's `README.md` also documents the output-model-object dispatch pattern (`srcOpMap`) each one uses.

## Registering your generator

There is no separate "install a plugin" step. A tool run is driven entirely by an `IToolConfiguration` — built with
`defineConfig()` (`src/config/config.ts`, also exported from the package root) — whose `generators` field is a plain
array of already-constructed `ITargetGenerator` instances:

```ts
// scala.config.js
import { defineConfig } from "antlr-ng";
import { ScalaTargetGenerator } from "antlr-ng-target-scala"; // your own package

export default defineConfig({
    grammarFiles: ["MyGrammar.g4"],
    generators: [new ScalaTargetGenerator()],
    generationOptions: {
        outputDirectory: "./generated",
    },
});
```

Run it with the config-file CLI flag, which dynamically imports the module and uses its default export as the
configuration:

```bash
antlr-ng --config scala.config.js
```

The `generators` array *is* the registry — adding your generator to it is the entire registration mechanism. You can
freely mix built-in and custom generators in the same array (e.g. `[new TypeScriptTargetGenerator(), new
ScalaTargetGenerator()]`) to generate different grammars in different languages from a single configuration.

## Selecting a target

When a grammar is processed, <span className="antlrng">antlr-ng</span> decides which of the configured generators
apply to it via `CodeGenerator.selectTargetGenerators()` (also exported from the package root):

- **0 or 1 generator configured** — that generator (or none) is used unconditionally. A grammar does not need a
  `language` option in this case.
- **2 or more generators configured** — each grammar's `language` option (see [Options](/options), defaults to
  `"TypeScript"` if not set) is matched case-insensitively against every configured generator's `language` and
  `languageSpecifiers`. Set it on any grammar that should use your custom target:

  ```antlr
  grammar MyGrammar;
  options { language = Scala; }
  ```

  If no configured generator matches, the run reports an error naming the unmatched language — check for a typo in
  either the grammar's `language` option or your generator's `language`/`languageSpecifiers`.

## Current limitations

- There is no scaffolding command or conformance test suite for new targets yet — validate a new generator by
  running it against representative grammars (e.g. from the
  [grammars-v4](https://github.com/antlr/grammars-v4) repository) and inspecting/compiling the output.
- The built-in generators under `src/default-target-generators/` are expected to move into their own package in the
  future; the `ITargetGenerator`/`GeneratorBase`/`defineConfig` exports described here are the stable surface to
  build against regardless of where the built-in implementations end up living.
