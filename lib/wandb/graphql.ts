import type { ParsedRunPath } from "@/types";

const RUN_CONSOLE_LOGS_QUERY = `
  query RunConsoleLogs(
    $entity: String!
    $project: String!
    $run: String!
    $last: Int!
  ) {
    project(name: $project, entityName: $entity) {
      run(name: $run) {
        id
        name
        displayName
        logLineCount
        logLines(last: $last, useImprovedPagination: true) {
          edges {
            node {
              line
              timestamp
              number
              level
            }
          }
        }
      }
    }
  }
`;

const RUN_LOG_META_QUERY = `
  query RunLogMeta($entity: String!, $project: String!, $run: String!) {
    project(name: $project, entityName: $entity) {
      run(name: $run) {
        id
        name
        displayName
        logLineCount
      }
    }
  }
`;

interface LogLineNode {
  line?: string | null;
  timestamp?: string | null;
  number?: number | null;
  level?: string | null;
}

interface ConsoleLogsGraphQlResponse {
  data?: {
    project?: {
      run?: {
        id?: string;
        name?: string;
        displayName?: string | null;
        logLineCount?: number | null;
        logLines?: {
          edges?: Array<{ node?: LogLineNode | null } | null>;
        } | null;
      } | null;
    } | null;
  };
  errors?: Array<{ message?: string }>;
}

export interface WandbLogLine {
  line: string;
  wandbTimestamp: string | null;
}

export interface ConsoleLogFetchResult {
  entries: WandbLogLine[];
  logLineCount: number | null;
  fetchedLines: number;
  runName: string;
}

export interface RunLogMeta {
  id: string;
  name: string;
  displayName: string | null;
  logLineCount: number | null;
}

function getApiKey(): string | undefined {
  return process.env.WANDB_API_KEY?.trim() || undefined;
}

function authHeaders(contentType?: string): Record<string, string> {
  const headers: Record<string, string> = {};
  if (contentType) {
    headers["Content-Type"] = contentType;
  }

  const apiKey = getApiKey();
  if (apiKey) {
    headers.Authorization = `Basic ${Buffer.from(`api:${apiKey}`).toString("base64")}`;
  }

  return headers;
}

async function postGraphQl<T>(
  query: string,
  variables: Record<string, string | number | boolean>,
): Promise<T> {
  const response = await fetch("https://api.wandb.ai/graphql", {
    method: "POST",
    headers: authHeaders("application/json"),
    body: JSON.stringify({ query, variables }),
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`W&B GraphQL HTTP ${response.status}`);
  }

  const payload = (await response.json()) as T & {
    errors?: Array<{ message?: string }>;
  };

  if (payload.errors?.length) {
    throw new Error(
      payload.errors.map((entry) => entry.message ?? "GraphQL error").join("; "),
    );
  }

  return payload;
}

export function entriesFromLogLineEdges(
  edges: Array<{ node?: LogLineNode | null } | null | undefined>,
): WandbLogLine[] {
  return edges
    .map((edge) => {
      const line = edge?.node?.line?.trim();
      if (!line) {
        return null;
      }
      return {
        line,
        wandbTimestamp: edge?.node?.timestamp?.trim() ?? null,
      };
    })
    .filter((entry): entry is WandbLogLine => entry !== null);
}

function requireApiKey(): void {
  if (!getApiKey()) {
    throw new Error(
      "WANDB_API_KEY is required to fetch console logs. Add it to .env.local.",
    );
  }
}

export async function fetchRunLogMeta(
  parsed: ParsedRunPath,
): Promise<RunLogMeta> {
  requireApiKey();

  const payload = await postGraphQl<ConsoleLogsGraphQlResponse>(
    RUN_LOG_META_QUERY,
    {
      entity: parsed.entity,
      project: parsed.project,
      run: parsed.runId,
    },
  );

  const run = payload.data?.project?.run;
  if (!run?.name) {
    throw new Error(
      `W&B run not found: ${parsed.entity}/${parsed.project}/${parsed.runId}. Check the run ID.`,
    );
  }

  return {
    id: run.id ?? run.name,
    name: run.name,
    displayName: run.displayName ?? null,
    logLineCount: run.logLineCount ?? null,
  };
}

export async function fetchConsoleLogLines(
  parsed: ParsedRunPath,
  lineLimit: number,
): Promise<ConsoleLogFetchResult> {
  requireApiKey();

  const payload = await postGraphQl<ConsoleLogsGraphQlResponse>(
    RUN_CONSOLE_LOGS_QUERY,
    {
      entity: parsed.entity,
      project: parsed.project,
      run: parsed.runId,
      last: lineLimit,
    },
  );

  const run = payload.data?.project?.run;
  if (!run?.name) {
    throw new Error(
      `W&B run not found: ${parsed.entity}/${parsed.project}/${parsed.runId}. Check the run ID.`,
    );
  }

  const entries = entriesFromLogLineEdges(run.logLines?.edges ?? []);
  const logLineCount = run.logLineCount ?? null;

  if (entries.length === 0 && (logLineCount ?? 0) === 0) {
    throw new Error(`No console logs available for run ${parsed.runId}.`);
  }

  return {
    entries,
    logLineCount,
    fetchedLines: entries.length,
    runName: run.name,
  };
}
