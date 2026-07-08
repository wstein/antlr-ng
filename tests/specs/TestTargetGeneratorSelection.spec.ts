/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { describe, expect, it } from "vitest";

import { selectTargetGenerators } from "../../src/codegen/CodeGenerator.js";
import type { ITargetGenerator } from "../../src/codegen/ITargetGenerator.js";
import { defineConfig } from "../../src/config/config.js";
import { CSharpTargetGenerator } from "../../src/default-target-generators/CSharpTargetGenerator.js";
import { TypeScriptTargetGenerator } from "../../src/default-target-generators/TypeScriptTargetGenerator.js";
import { generateRandomFilename } from "../../src/support/fs-helpers.js";
import { fileSystem } from "../../src/tool-parameters.js";
import { IssueCode } from "../../src/tool/Issues.js";
import { ToolTestUtils } from "../ToolTestUtils.js";

const fakeGenerator = (language: string, languageSpecifiers: string[]): ITargetGenerator => {
    return { language, languageSpecifiers } as ITargetGenerator;
};

describe("selectTargetGenerators", () => {
    it("returns an empty list unchanged when nothing is configured (no code generation)", () => {
        expect(selectTargetGenerators("Scala", [])).toEqual([]);
    });

    it("returns the sole generator regardless of the requested language", () => {
        const generator = fakeGenerator("Cpp", ["cpp", "c++"]);
        expect(selectTargetGenerators("Scala", [generator])).toEqual([generator]);
    });

    it("matches by `language`, case-insensitively, once 2+ generators are configured", () => {
        const cpp = fakeGenerator("Cpp", ["cpp", "c++"]);
        const ts = fakeGenerator("TypeScript", ["typescript", "ts"]);

        expect(selectTargetGenerators("cpp", [cpp, ts])).toEqual([cpp]);
        expect(selectTargetGenerators("TYPESCRIPT", [cpp, ts])).toEqual([ts]);
    });

    it("matches by `languageSpecifiers`, case-insensitively, once 2+ generators are configured", () => {
        const cpp = fakeGenerator("Cpp", ["cpp", "c++"]);
        const ts = fakeGenerator("TypeScript", ["typescript", "ts"]);

        expect(selectTargetGenerators("C++", [cpp, ts])).toEqual([cpp]);
        expect(selectTargetGenerators("TS", [cpp, ts])).toEqual([ts]);
    });

    it("returns an empty list when no configured generator matches, once 2+ are configured", () => {
        const cpp = fakeGenerator("Cpp", ["cpp", "c++"]);
        const ts = fakeGenerator("TypeScript", ["typescript", "ts"]);

        expect(selectTargetGenerators("Scala", [cpp, ts])).toEqual([]);
    });
});

describe("Tool target generator selection (end to end)", () => {
    const tsGenerator = new TypeScriptTargetGenerator();
    tsGenerator.setUp();
    const csGenerator = new CSharpTargetGenerator(false);
    csGenerator.setUp();

    it("routes a grammar to only its matching generator when multiple are configured", () => {
        const tempDir = generateRandomFilename("/tmp/AntlrTargetSelection-");
        fileSystem.mkdirSync(tempDir, { recursive: true });

        try {
            const queue = ToolTestUtils.antlrOnString(defineConfig({
                generationOptions: { outputDirectory: tempDir },
                grammarFiles: [tempDir + "/T.g4"],
                generators: [tsGenerator, csGenerator],
            }), "grammar T;\noptions { language=CSharp; }\na : 'a' ;\n", false);

            expect(queue.all).toHaveLength(0);

            const files = fileSystem.readdirSync(tempDir) as string[];
            expect(files.some((f) => {return f.endsWith(".cs");})).toBe(true);
            expect(files.some((f) => {return f.endsWith(".ts");})).toBe(false);
        } finally {
            fileSystem.rmSync(tempDir, { recursive: true });
        }
    });

    it("reports NoMatchingTargetGenerator when a grammar's language matches no configured generator", () => {
        const tempDir = generateRandomFilename("/tmp/AntlrTargetSelection-");
        fileSystem.mkdirSync(tempDir, { recursive: true });

        try {
            const queue = ToolTestUtils.antlrOnString(defineConfig({
                generationOptions: { outputDirectory: tempDir },
                grammarFiles: [tempDir + "/T.g4"],
                generators: [tsGenerator, csGenerator],
            }), "grammar T;\noptions { language=Scala; }\na : 'a' ;\n", false);

            // A combined grammar is split into an implicit lexer and the parser grammar, each processed
            // independently, so the error may be reported once per sub-grammar.
            expect(queue.errors.length).toBeGreaterThan(0);
            expect(queue.errors.every((issue) => {
                return issue.code === IssueCode.NoMatchingTargetGenerator;
            })).toBe(true);
        } finally {
            fileSystem.rmSync(tempDir, { recursive: true });
        }
    });
});
