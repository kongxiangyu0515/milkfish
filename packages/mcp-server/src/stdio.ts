#!/usr/bin/env node
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { REGISTRY } from "@milkfish/catalog/registry";
import { createMilkfishMcpServer } from "./server";

await createMilkfishMcpServer(REGISTRY).connect(new StdioServerTransport());
