import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { describe, expect, it } from "vitest";
import { createServer } from "../src/server.js";

function firstTextContent(result: unknown): string {
  if (
    typeof result === "object" &&
    result !== null &&
    "content" in result &&
    Array.isArray(result.content)
  ) {
    const textContent = result.content.find(
      (item: unknown): item is { type: "text"; text: string } =>
        typeof item === "object" &&
        item !== null &&
        "type" in item &&
        item.type === "text" &&
        "text" in item &&
        typeof item.text === "string",
    );
    if (textContent) return textContent.text;
  }
  throw new Error("MCP result did not contain text content.");
}

describe("registered MCP surface", () => {
  it("exposes exactly three tools, two resources, and one prompt", async () => {
    const [clientTransport, serverTransport] =
      InMemoryTransport.createLinkedPair();
    const client = new Client({ name: "surface-test", version: "1.0.0" });
    const server = createServer();
    try {
      await Promise.all([
        client.connect(clientTransport),
        server.connect(serverTransport),
      ]);
      const [tools, resources, prompts] = await Promise.all([
        client.listTools(),
        client.listResources(),
        client.listPrompts(),
      ]);

      expect(tools.tools.map((tool) => tool.name).sort()).toEqual([
        "get_part_stock",
        "get_technician_availability",
        "reserve_part_for_job",
      ]);
      expect(resources.resources.map((resource) => resource.uri).sort()).toEqual([
        "serviceforge://catalog/parts",
        "serviceforge://session/dispatch-brief",
      ]);
      expect(prompts.prompts.map((prompt) => prompt.name)).toEqual([
        "prep-job-dispatch",
      ]);
      expect(
        tools.tools.find((tool) => tool.name === "get_part_stock")?.description,
      ).toContain("after SKU resolution");
      expect(
        tools.tools.find((tool) => tool.name === "reserve_part_for_job")
          ?.description,
      ).toContain("explicitly confirms");

      const prompt = await client.getPrompt({
        name: "prep-job-dispatch",
        arguments: { jobId: "J-104" },
      });
      expect(JSON.stringify(prompt)).toContain(
        "Do not call reserve_part_for_job",
      );
    } finally {
      await client.close();
      await server.close();
    }
  });

  it("returns structured boundary validation without making backend calls", async () => {
    const [clientTransport, serverTransport] =
      InMemoryTransport.createLinkedPair();
    const client = new Client({ name: "validation-test", version: "1.0.0" });
    const server = createServer();
    try {
      await Promise.all([
        client.connect(clientTransport),
        server.connect(serverTransport),
      ]);
      const result = await client.callTool({
        name: "reserve_part_for_job",
        arguments: { sku: "CMP-CLUTCH", jobId: "J-104", quantity: 0 },
      });
      expect(result.isError).toBe(true);
      expect(JSON.parse(firstTextContent(result))).toEqual({
        error: {
          code: "VALIDATION_ERROR",
          field: "quantity",
          message: "Quantity must be greater than zero.",
        },
      });

      const emptySkuResult = await client.callTool({
        name: "get_part_stock",
        arguments: { sku: " " },
      });
      expect(emptySkuResult.isError).toBe(true);
      expect(
        JSON.parse(
          firstTextContent(emptySkuResult),
        ).error.message,
      ).toBe("SKU must be non-empty.");
    } finally {
      await client.close();
      await server.close();
    }
  });
});
