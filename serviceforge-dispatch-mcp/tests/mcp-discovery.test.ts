import assert from "node:assert/strict";
import { createServer as createHttpServer } from "node:http";
import type { AddressInfo } from "node:net";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

function localStamp(hour: number): string {
  const current = new Date();
  return `${current.getFullYear()}-${String(current.getMonth() + 1).padStart(2, "0")}-${String(current.getDate()).padStart(2, "0")}T${String(hour).padStart(2, "0")}:00:00`;
}

test("stdio server exposes three tools, two resources, and one dispatch prompt", async () => {
  const backend = createHttpServer((request, response) => {
    response.setHeader("Content-Type", "application/json");
    if (request.url === "/api/technicians") {
      response.end(JSON.stringify([
        { id: 1, name: "Jordan Reyes", region: "North" },
        { id: 2, name: "Priya Nair", region: "South" }
      ]));
      return;
    }

    if (request.url === "/api/technicians/1/jobs") {
      response.end(JSON.stringify([{
        id: 2,
        technicianId: 1,
        customerName: "Private Customer",
        startTime: localStamp(14),
        endTime: localStamp(15),
        status: "SCHEDULED"
      }]));
      return;
    }

    if (request.url === "/api/technicians/2/jobs") {
      response.end(JSON.stringify([]));
      return;
    }

    if (request.url?.startsWith("/api/technicians/1/availability?")) {
      const url = new URL(request.url, "http://localhost");
      response.end(JSON.stringify({
        jobId: url.searchParams.get("jobId"),
        technicianId: 1,
        available: true,
        reason: "Technician is available for the requested time window.",
        travelBufferMinutes: 45,
        conflictingJobStart: null,
        conflictingJobEnd: null
      }));
      return;
    }

    response.statusCode = 404;
    response.end(JSON.stringify({ message: "Not found" }));
  });

  await new Promise<void>((resolveListen, rejectListen) => {
    backend.once("error", rejectListen);
    backend.listen(0, "127.0.0.1", resolveListen);
  });
  const port = (backend.address() as AddressInfo).port;
  const entryPoint = resolve(fileURLToPath(new URL("../dist/index.js", import.meta.url)));
  const env = Object.fromEntries(
    Object.entries(process.env).filter((entry): entry is [string, string] => typeof entry[1] === "string")
  );
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [entryPoint],
    env: { ...env, SERVICEFORGE_BASE_URL: `http://127.0.0.1:${port}` }
  });
  const client = new Client({ name: "serviceforge-mcp-test", version: "1.0.0" });

  try {
    await client.connect(transport);
    const tools = await client.listTools();
    const resources = await client.listResources();
    const prompts = await client.listPrompts();

    assert.deepEqual(
      tools.tools.map((tool) => tool.name).sort(),
      ["get_technician_availability", "get_technician_jobs", "list_technicians"]
    );
    assert.deepEqual(
      resources.resources.map((resource) => resource.uri).sort(),
      ["serviceforge://catalog/technicians", "serviceforge://session/dispatch-brief"]
    );
    assert.deepEqual(prompts.prompts.map((prompt) => prompt.name), ["prep-job-dispatch"]);

    const catalogue = await client.readResource({ uri: "serviceforge://catalog/technicians" });
    assert.equal(catalogue.contents.length, 1);
    assert.equal(String(catalogue.contents[0].text).includes("Jordan Reyes"), true);

    const listedTechnicians = await client.callTool({ name: "list_technicians", arguments: {} });
    assert.equal(listedTechnicians.isError, undefined);
    assert.match(String(listedTechnicians.content[0]?.text), /Jordan Reyes/);

    const technicianJobs = await client.callTool({
      name: "get_technician_jobs",
      arguments: { technicianId: "1" }
    });
    assert.equal(technicianJobs.isError, undefined);
    assert.match(String(technicianJobs.content[0]?.text), /"jobId":"2"/);
    assert.equal(String(technicianJobs.content[0]?.text).includes("Private Customer"), false);

    const briefResponse = await client.readResource({ uri: "serviceforge://session/dispatch-brief" });
    const briefText = String(briefResponse.contents[0].text);
    const brief = JSON.parse(briefText) as { scheduledJobsThisAfternoon: Array<{ jobId: string }> };
    assert.equal(brief.scheduledJobsThisAfternoon[0]?.jobId, "2");
    assert.equal(briefText.includes("Private Customer"), false);
    assert.ok(Buffer.byteLength(briefText, "utf8") < 2_048);

    const prompt = await client.getPrompt({ name: "prep-job-dispatch", arguments: { jobId: "2" } });
    const promptContent = prompt.messages[0]?.content;
    assert.ok(typeof promptContent === "object" && "text" in promptContent);
    assert.match(promptContent.text, /job 2/);

    const availability = await client.callTool({
      name: "get_technician_availability",
      arguments: {
        jobId: "2",
        technicianId: "1",
        windowStart: localStamp(14),
        windowEnd: localStamp(15)
      }
    });
    assert.equal(availability.isError, undefined);
    assert.match(String(availability.content[0]?.text), /travelBufferMinutes/);

    const invalidWindow = await client.callTool({
      name: "get_technician_availability",
      arguments: {
        jobId: "2",
        technicianId: "1",
        windowStart: localStamp(15),
        windowEnd: localStamp(14)
      }
    });
    assert.equal(invalidWindow.isError, true);
  } finally {
    await client.close();
    await new Promise<void>((resolveClose, rejectClose) =>
      backend.close((error) => error ? rejectClose(error) : resolveClose())
    );
  }
});
