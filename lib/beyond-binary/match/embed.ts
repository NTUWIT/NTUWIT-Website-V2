import "server-only";

import { existsSync } from "node:fs";
import path from "node:path";
import type { FeatureExtractionPipeline } from "@huggingface/transformers";

/**
 * Sentence embeddings with all-MiniLM-L6-v2, run inside our own server function with transformers.js.
 * Nothing a participant writes is sent to an AI provider, and there is no key, quota or bill.
 *
 * `yarn model` (part of `yarn build`) puts the model in models/. Without it, for example on a fresh
 * checkout in dev, transformers.js downloads the same files once into the system's temporary folder.
 */
export const DIMENSIONS = 384;
const MODEL = "Xenova/all-MiniLM-L6-v2";
const MODELS_DIR = path.join(process.cwd(), "models");

let ready: Promise<FeatureExtractionPipeline> | null = null;

function model() {
  ready ??= (async () => {
    const { env, pipeline } = await import("@huggingface/transformers");
    const local = existsSync(path.join(MODELS_DIR, MODEL, "onnx", "model_quantized.onnx"));
    env.localModelPath = MODELS_DIR;
    env.allowLocalModels = local;
    env.allowRemoteModels = !local;
    env.cacheDir = path.join(process.env.TMPDIR ?? "/tmp", "bb-models");
    return pipeline("feature-extraction", MODEL, { dtype: "q8" });
  })().catch((e) => {
    ready = null; // retry on the next request instead of caching the failure
    throw e;
  });
  return ready;
}

/** A unit-length vector, as a pgvector literal. Empty text gives null. */
export async function embed(text: string): Promise<string | null> {
  if (!text.trim()) return null;
  const v = await (await model())(text, { pooling: "mean", normalize: true });
  return `[${Array.from(v.data as Float32Array, (n) => n.toFixed(6)).join(",")}]`;
}
