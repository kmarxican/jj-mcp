import { describe, it, expect, vi, beforeEach } from "vitest";
import { handleToolRequest } from "../handlers/tools.js";
import type { CallToolRequest } from "@modelcontextprotocol/sdk/types.js";
import type { Server } from "@modelcontextprotocol/sdk/server/index.js";

vi.mock("../jj.js", () => ({
  jjStatus: vi.fn(() => ({ success: true, stdout: "status", stderr: "", data: "status" })),
  jjLog: vi.fn(() => ({ success: true, stdout: "log", stderr: "", data: "log" })),
  jjDiff: vi.fn(() => ({ success: true, stdout: "", stderr: "", data: "" })),
  jjDescribe: vi.fn(() => ({ success: true, stdout: "", stderr: "", data: "" })),
  jjCommit: vi.fn(() => ({ success: true, stdout: "", stderr: "", data: "" })),
  jjNew: vi.fn(() => ({ success: true, stdout: "", stderr: "", data: "" })),
  jjAbandon: vi.fn(() => ({ success: true, stdout: "abandoned", stderr: "", data: "abandoned" })),
  jjRebase: vi.fn(() => ({ success: true, stdout: "rebased", stderr: "", data: "rebased" })),
  jjBookmarkList: vi.fn(() => ({ success: true, stdout: "", stderr: "", data: "" })),
  jjBookmarkCreate: vi.fn(() => ({ success: true, stdout: "", stderr: "", data: "" })),
  jjBookmarkDelete: vi.fn(() => ({ success: true, stdout: "deleted", stderr: "", data: "deleted" })),
  getJjVersion: vi.fn(() => "jj 0.15.1"),
  isJjRepo: vi.fn(() => true),
  jjInit: vi.fn(() => ({ success: true, stdout: "", stderr: "", data: "" })),
  jjSquash: vi.fn(() => ({ success: true, stdout: "squashed", stderr: "", data: "squashed" })),
  jjSplit: vi.fn(() => ({ success: true, stdout: "split", stderr: "", data: "split" })),
  jjUndo: vi.fn(() => ({ success: true, stdout: "", stderr: "", data: "" })),
  jjRedo: vi.fn(() => ({ success: true, stdout: "", stderr: "", data: "" })),
  jjRestore: vi.fn(() => ({ success: true, stdout: "restored", stderr: "", data: "restored" })),
  jjEdit: vi.fn(() => ({ success: true, stdout: "", stderr: "", data: "" })),
  jjNext: vi.fn(() => ({ success: true, stdout: "", stderr: "", data: "" })),
  jjPrev: vi.fn(() => ({ success: true, stdout: "", stderr: "", data: "" })),
  jjGitFetch: vi.fn(() => ({ success: true, stdout: "", stderr: "", data: "" })),
  jjGitPush: vi.fn(() => ({ success: true, stdout: "pushed", stderr: "", data: "pushed" })),
  jjGitImport: vi.fn(() => ({ success: true, stdout: "", stderr: "", data: "" })),
  jjGitExport: vi.fn(() => ({ success: true, stdout: "exported", stderr: "", data: "exported" })),
  jjGitClone: vi.fn(() => ({ success: true, stdout: "", stderr: "", data: "" })),
  jjObslog: vi.fn(() => ({ success: true, stdout: "", stderr: "", data: "" })),
  jjOpLog: vi.fn(() => ({ success: true, stdout: "", stderr: "", data: "" })),
  jjWorkspaceList: vi.fn(() => ({ success: true, stdout: "", stderr: "", data: "" })),
  jjWorkspaceAdd: vi.fn(() => ({ success: true, stdout: "", stderr: "", data: "" })),
  jjConfigGet: vi.fn(() => ({ success: true, stdout: "", stderr: "", data: "" })),
  jjConfigSet: vi.fn(() => ({ success: true, stdout: "set", stderr: "", data: "set" })),
  jjBisect: vi.fn(() => ({ success: true, stdout: "", stderr: "", data: "" })),
  jjFileShow: vi.fn(() => ({ success: true, stdout: "", stderr: "", data: "" })),
  jjTagList: vi.fn(() => ({ success: true, stdout: "", stderr: "", data: "" })),
  jjTagCreate: vi.fn(() => ({ success: true, stdout: "", stderr: "", data: "" })),
  jjSparse: vi.fn(() => ({ success: true, stdout: "sparse", stderr: "", data: "sparse" })),
}));

function makeRequest(name: string, args: Record<string, unknown> = {}): CallToolRequest {
  return { method: "tools/call", params: { name, arguments: args } };
}

function makeServer(supportsElicitation = false): Server {
  return {
    getClientCapabilities: vi.fn(() =>
      supportsElicitation ? { elicitation: { form: {} } } : undefined
    ),
    elicitInput: vi.fn(() => Promise.resolve({ action: "accept", content: { confirmed: true } })),
  } as unknown as Server;
}

describe("guardrails: hard safety blocks (pre-confirmation)", () => {
  let server: Server;
  beforeEach(() => {
    vi.clearAllMocks();
    server = makeServer();
  });

  it("jj_abandon with empty revset is hard-blocked", async () => {
    const result = await handleToolRequest(makeRequest("jj_abandon", { revset: "" }), server);
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toMatch(/Safety block/);
    expect(result.content[0].text).toMatch(/revset/);
  });

  it("jj_abandon with missing revset is hard-blocked", async () => {
    const result = await handleToolRequest(makeRequest("jj_abandon", {}), server);
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toMatch(/Safety block/);
  });

  it("jj_rebase with missing source is hard-blocked", async () => {
    const result = await handleToolRequest(makeRequest("jj_rebase", { destination: "main" }), server);
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toMatch(/source/);
  });

  it("jj_rebase with missing destination is hard-blocked", async () => {
    const result = await handleToolRequest(makeRequest("jj_rebase", { source: "abc" }), server);
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toMatch(/destination/);
  });

  it("jj_restore with no args is hard-blocked", async () => {
    const result = await handleToolRequest(makeRequest("jj_restore", {}), server);
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toMatch(/Safety block/);
    expect(result.content[0].text).toMatch(/ALL files/);
  });
});

describe("guardrails: confirmation token fallback (no elicitation support)", () => {
  let server: Server;
  beforeEach(() => {
    vi.clearAllMocks();
    server = makeServer(false);
  });

  it("jj_abandon without confirmed returns pre-execution warning", async () => {
    const result = await handleToolRequest(makeRequest("jj_abandon", { revset: "abc123" }), server);
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toMatch(/PRE-EXECUTION WARNING/);
    expect(result.content[0].text).toMatch(/confirmed: true/);
  });

  it("jj_abandon with confirmed:true bypasses gate and executes", async () => {
    const result = await handleToolRequest(makeRequest("jj_abandon", { revset: "abc123", confirmed: true }), server);
    expect(result.isError).toBeUndefined();
  });

  it("jj_rebase without confirmed returns pre-execution warning", async () => {
    const result = await handleToolRequest(makeRequest("jj_rebase", { source: "abc", destination: "main" }), server);
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toMatch(/PRE-EXECUTION WARNING/);
  });

  it("jj_rebase with confirmed:true executes", async () => {
    const result = await handleToolRequest(makeRequest("jj_rebase", { source: "abc", destination: "main", confirmed: true }), server);
    expect(result.isError).toBeUndefined();
  });

  it("jj_squash without confirmed returns pre-execution warning", async () => {
    const result = await handleToolRequest(makeRequest("jj_squash", {}), server);
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toMatch(/PRE-EXECUTION WARNING/);
  });

  it("jj_squash with confirmed:true executes", async () => {
    const result = await handleToolRequest(makeRequest("jj_squash", { confirmed: true }), server);
    expect(result.isError).toBeUndefined();
  });

  it("jj_restore with from and no confirmed returns warning", async () => {
    const result = await handleToolRequest(makeRequest("jj_restore", { from: "@-" }), server);
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toMatch(/PRE-EXECUTION WARNING/);
  });

  it("jj_restore with from and confirmed:true executes", async () => {
    const result = await handleToolRequest(makeRequest("jj_restore", { from: "@-", confirmed: true }), server);
    expect(result.isError).toBeUndefined();
  });

  it("jj_git_push without confirmed returns warning", async () => {
    const result = await handleToolRequest(makeRequest("jj_git_push", {}), server);
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toMatch(/PRE-EXECUTION WARNING/);
  });

  it("jj_config_set with user scope warning message includes scope context", async () => {
    const result = await handleToolRequest(makeRequest("jj_config_set", { name: "foo", value: "bar", scope: "user" }), server);
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toMatch(/user.*scope/i);
  });

  it("jj_sparse with remove and no confirmed returns warning", async () => {
    const result = await handleToolRequest(makeRequest("jj_sparse", { remove: ["src/"] }), server);
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toMatch(/PRE-EXECUTION WARNING/);
  });

  it("jj_sparse list-only does NOT trigger gate", async () => {
    const result = await handleToolRequest(makeRequest("jj_sparse", { list: true }), server);
    expect(result.isError).toBeUndefined();
  });

  it("jj_bookmark_delete without confirmed returns warning", async () => {
    const result = await handleToolRequest(makeRequest("jj_bookmark_delete", { name: "my-branch" }), server);
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toMatch(/PRE-EXECUTION WARNING/);
  });
});

describe("guardrails: .git/.jj path protection", () => {
  let server: Server;
  beforeEach(() => {
    vi.clearAllMocks();
    server = makeServer();
  });

  it("cwd pointing to .git is hard-blocked", async () => {
    const result = await handleToolRequest(makeRequest("jj_status", { cwd: "/repo/.git" }), server);
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toMatch(/Safety block/);
    expect(result.content[0].text).toMatch(/\.git/);
  });

  it("cwd pointing to .jj is hard-blocked", async () => {
    const result = await handleToolRequest(makeRequest("jj_status", { cwd: "/repo/.jj" }), server);
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toMatch(/Safety block/);
  });

  it("string arg containing .git path is hard-blocked", async () => {
    const result = await handleToolRequest(makeRequest("jj_file_show", { path: ".git/config" }), server);
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toMatch(/Safety block/);
  });

  it("string arg containing .jj path is hard-blocked", async () => {
    const result = await handleToolRequest(makeRequest("jj_file_show", { path: ".jj/repo/store" }), server);
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toMatch(/Safety block/);
  });

  it("string array arg containing .git path is hard-blocked", async () => {
    const result = await handleToolRequest(makeRequest("jj_restore", { paths: ["src/foo.ts", ".git/ORIG_HEAD"], from: "@-", confirmed: true }), server);
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toMatch(/Safety block/);
  });

  it("string array arg containing .jj path is hard-blocked", async () => {
    const result = await handleToolRequest(makeRequest("jj_sparse", { add: [".jj/"], confirmed: true }), server);
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toMatch(/Safety block/);
  });

  it("normal path is NOT blocked", async () => {
    const result = await handleToolRequest(makeRequest("jj_file_show", { path: "src/foo.ts" }), server);
    expect(result.isError).toBeUndefined();
  });

  it("path with git in name (not .git dir) is NOT blocked", async () => {
    const result = await handleToolRequest(makeRequest("jj_file_show", { path: "src/git-utils.ts" }), server);
    expect(result.isError).toBeUndefined();
  });
});

describe("guardrails: elicitInput path (client supports elicitation)", () => {
  it("calls elicitInput and proceeds when user confirms", async () => {
    const server = makeServer(true);
    const result = await handleToolRequest(makeRequest("jj_abandon", { revset: "abc123" }), server);
    expect(server.elicitInput).toHaveBeenCalledOnce();
    expect(result.isError).toBeUndefined();
  });

  it("blocks when elicitInput returns action:decline", async () => {
    const server = makeServer(true);
    vi.mocked(server.elicitInput).mockResolvedValueOnce({ action: "decline" });
    const result = await handleToolRequest(makeRequest("jj_abandon", { revset: "abc123" }), server);
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toMatch(/cancelled/);
  });

  it("blocks when elicitInput returns confirmed:false", async () => {
    const server = makeServer(true);
    vi.mocked(server.elicitInput).mockResolvedValueOnce({ action: "accept", content: { confirmed: false } });
    const result = await handleToolRequest(makeRequest("jj_abandon", { revset: "abc123" }), server);
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toMatch(/cancelled/);
  });

  it("confirmed:true bypasses elicitInput entirely", async () => {
    const server = makeServer(true);
    const result = await handleToolRequest(makeRequest("jj_abandon", { revset: "abc123", confirmed: true }), server);
    expect(server.elicitInput).not.toHaveBeenCalled();
    expect(result.isError).toBeUndefined();
  });
});
