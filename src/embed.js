import { rawEmbed, embeddingModel, db } from './infra.js';

/**
 * Embed text and log the cost.
 * TODO: After a successful embedding API call (cache miss or cache hit),
 *   insert one row into embedding_costs with:
 *     model_version = embeddingModel
 *     text_length   = text.length
 *     token_estimate = Math.ceil(text.length / 4)   (rough estimate, not exact)
 *     dollar_cost    = (token_estimate / 1_000_000) * 0.02
 * Note: this is an estimate. Exact counts require the model's tokenizer.
 */
export async function embed(text) {
  const vector = await rawEmbed(text);

  const tokenEstimate = Math.ceil(text.length / 4);
  const dollarCost = (tokenEstimate / 1_000_000) * 0.02;
  try {
    await db.query(
      `INSERT INTO embedding_costs (model_version, text_length, token_estimate, dollar_cost)
       VALUES ($1, $2, $3, $4)`,
      [embeddingModel, text.length, tokenEstimate, dollarCost]
    );
  } catch (error) {
    console.error('Failed to log embedding cost:', error);
  }

  return vector;
}
