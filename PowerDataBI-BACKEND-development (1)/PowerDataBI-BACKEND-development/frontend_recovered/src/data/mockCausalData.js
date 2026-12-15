/**
 * Mock data for Causal AI Analysis
 * Matches the new API response structure
 */

export const mockCausalAnalysis = {
  analysis_id: "8afbb964-17ac-468c-b1dc-eb0bb340851e",
  dataset_id: "4cc104e2-8030-4efc-8516-53af9dbc611a",
  outcome: "net_revenue",
  causal_graph: {
      nodes: [
          "net_revenue",
          "new_customer",
          "is_campaign_period",
          "unit_price",
          "discount_pct",
          "quantity",
          "gross_revenue",
          "discount_amount",
          "shipping_cost",
          "ad_spend_attributed"
      ],
      edges: [
          {
              from: "new_customer",
              to: "net_revenue",
              effect: -0.24,
              strength: "moderate"
          },
          {
              from: "is_campaign_period",
              to: "net_revenue",
              effect: 0.32,
              strength: "moderate"
          },
          {
              from: "unit_price",
              to: "net_revenue",
              effect: 0.99,
              strength: "strong"
          },
          {
              from: "discount_pct",
              to: "net_revenue",
              effect: 0.35,
              strength: "moderate"
          },
          {
              from: "quantity",
              to: "net_revenue",
              effect: -0.21,
              strength: "moderate"
          },
          {
              from: "gross_revenue",
              to: "net_revenue",
              effect: 0.99,
              strength: "strong"
          },
          {
              from: "discount_amount",
              to: "net_revenue",
              effect: 0.96,
              strength: "strong"
          },
          {
              from: "shipping_cost",
              to: "net_revenue",
              effect: 0.88,
              strength: "strong"
          },
          {
              from: "ad_spend_attributed",
              to: "net_revenue",
              effect: 0.90,
              strength: "strong"
          }
      ]
  },
  key_drivers: [
      {
          cause: "discount_pct",
          effect_on_outcome: 458.41,
          impact_level: "VERY STRONG",
          direction: "increases",
          confidence: "High",
          interpretation: "When discount_pct goes up by 1, net_revenue increases by $458.41"
      },
      {
          cause: "is_campaign_period",
          effect_on_outcome: 122.16,
          impact_level: "VERY STRONG",
          direction: "increases",
          confidence: "High",
          interpretation: "When is_campaign_period goes up by 1, net_revenue increases by $122.16"
      },
      {
          cause: "new_customer",
          effect_on_outcome: -91.31,
          impact_level: "VERY STRONG",
          direction: "decreases",
          confidence: "High",
          interpretation: "When new_customer goes up by 1, net_revenue decreases by $91.31"
      },
      {
          cause: "quantity",
          effect_on_outcome: -59.99,
          impact_level: "STRONG",
          direction: "decreases",
          confidence: "High",
          interpretation: "When quantity goes up by 1, net_revenue decreases by $59.99"
      },
      {
          cause: "shipping_cost",
          effect_on_outcome: 27.77,
          impact_level: "MODERATE",
          direction: "increases",
          confidence: "High",
          interpretation: "When shipping_cost goes up by 1, net_revenue increases by $27.77"
      },
      {
          cause: "ad_spend_attributed",
          effect_on_outcome: 16.90,
          impact_level: "MODERATE",
          direction: "increases",
          confidence: "High",
          interpretation: "When ad_spend_attributed goes up by 1, net_revenue increases by $16.90"
      },
      {
          cause: "discount_amount",
          effect_on_outcome: 2.55,
          impact_level: "SMALL",
          direction: "increases",
          confidence: "High",
          interpretation: "When discount_amount goes up by 1, net_revenue increases by $2.55"
      },
      {
          cause: "gross_revenue",
          effect_on_outcome: 0.73,
          impact_level: "SMALL",
          direction: "increases",
          confidence: "High",
          interpretation: "When gross_revenue goes up by 1, net_revenue increases by $0.73"
      },
      {
          cause: "unit_price",
          effect_on_outcome: 0.71,
          impact_level: "SMALL",
          direction: "increases",
          confidence: "High",
          interpretation: "When unit_price goes up by 1, net_revenue increases by $0.71"
      }
  ],
  summary: `
**WHAT DRIVES net_revenue?**
Your net revenue is most influenced by discounts, marketing campaigns, and customer type. Offering discounts and running campaigns significantly boost revenue, while attracting new customers surprisingly reduces it. Selling more items also slightly lowers revenue, likely due to costs or pricing strategies.

---

**TOP INSIGHTS**

1. **Discounts (%)**
 - *What it is*: Price reductions you offer.
 - *Effect*: **Increases revenue** by **$458 for every 1% discount**.
 - *Why it matters*: Customers spend much more when you offer deals.

2. **Marketing Campaigns**
 - *What it is*: Special promotions or sales periods.
 - *Effect*: **Increases revenue** by **$122 per campaign**.
 - *Why it matters*: Timed promotions drive significant sales spikes.

3. **New Customers**
 - *What it is*: First-time buyers.
 - *Effect*: **Decreases revenue** by **$91 per new customer**.
 - *Why it matters*: Acquiring new customers costs more (e.g., ads, discounts) than selling to existing ones.

4. **Quantity Sold**
 - *What it is*: Number of items sold per transaction.
 - *Effect*: **Decreases revenue** by **$60 per extra item sold**.
 - *Why it matters*: Bulk sales may involve lower margins or higher costs.

---

**WHAT-IF SCENARIOS**
- If you offered **20% fewer discounts**: Revenue would drop to **$125** (currently **$140**), losing **$15 per sale**.
- If you ran **20% fewer campaigns**: Revenue would drop to **$124**, losing **$16 per sale**.
- If you attracted **20% fewer new customers**: Revenue would **rise to $151**, gaining **$11 per sale**.

---

**RECOMMENDATIONS**

1. **Use discounts strategically during campaigns**
 *Why*: Discounts + campaigns have the biggest revenue impact.
 → *Expected result*: Maximize sales during high-traffic periods.

2. **Focus on existing customers over new ones**
 *Why*: New customers cost you $91 each; loyal buyers are more profitable.
 → *Expected result*: Higher revenue with less ad spending.

3. **Avoid over-discounting bulk orders**
 *Why*: Selling more items reduces revenue by $60 per extra unit.
 → *Expected result*: Protect margins by limiting bulk deals.
  `,
  recommendations: [
      "Focus on increasing discount_pct - it has a very strong positive effect (adds $458.41 per unit)",
      "Focus on increasing is_campaign_period - it has a very strong positive effect (adds $122.16 per unit)",
      "Consider reducing new_customer - it has a very strong negative effect (costs $91.31 per unit)"
  ],
  counterfactuals: [
      {
          scenario: "If discount_pct was 20% lower",
          predicted_outcome: "$125",
          actual_outcome: "$140",
          causal_effect: "-10.6%"
      },
      {
          scenario: "If is_campaign_period was 20% lower",
          predicted_outcome: "$124",
          actual_outcome: "$140",
          causal_effect: "-11.6%"
      },
      {
          scenario: "If new_customer was 20% lower",
          predicted_outcome: "$151",
          actual_outcome: "$140",
          causal_effect: "+7.6%"
      }
  ],
  created_at: "2025-11-26T06:28:34.012163"
};

// Helper function to simulate fetching the analysis
export const getCausalAnalysis = () => {
  return mockCausalAnalysis;
};
