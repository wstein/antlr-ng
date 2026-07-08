/*
 * Copyright (c) Mike Lischke. All rights reserved.
 * Licensed under the BSD 3-clause License. See License.txt in the project root for license information.
 */

import { describe, expect, it } from "vitest";

import {
    CodeGenerator, defineConfig, GeneratorBase, selectTargetGenerators, Tool,
    type IToolConfiguration, type ITargetGenerator,
} from "../../src/index.js";

describe("Public API surface for third-party target generators", () => {
    it("exposes CodeGenerator, GeneratorBase, defineConfig and selectTargetGenerators from the package root", () => {
        expect(typeof CodeGenerator).toBe("function");
        expect(typeof GeneratorBase).toBe("function");
        expect(typeof defineConfig).toBe("function");
        expect(typeof selectTargetGenerators).toBe("function");
        expect(typeof Tool).toBe("function");
    });

    it("lets a config declare a third-party generator instance without reaching into internal paths", () => {
        // A minimal, structurally-valid stand-in for a third-party generator (e.g. a Scala target). It doesn't need
        // to render anything for this test — it only has to type-check against `ITargetGenerator` and be accepted
        // by `defineConfig`, proving the public export surface is sufficient to build and register one.
        const fakeGenerator = { id: "generator.custom.scala", language: "Scala", languageSpecifiers: ["scala"] } as
            unknown as ITargetGenerator;

        const configuration: IToolConfiguration = defineConfig({
            grammarFiles: [],
            generators: [fakeGenerator],
        });

        expect(configuration.generators).toEqual([fakeGenerator]);
    });
});
