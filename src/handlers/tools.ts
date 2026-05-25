import type { CallToolRequest } from "@modelcontextprotocol/sdk/types.js";
import type { Server } from "@modelcontextprotocol/sdk/server/index.js";
import {
  jjStatus,
  jjLog,
  jjDiff,
  jjDescribe,
  jjCommit,
  jjNew,
  jjAbandon,
  jjRebase,
  jjBookmarkList,
  jjBookmarkCreate,
  jjBookmarkDelete,
  getJjVersion,
  isJjRepo,
  jjInit,
  jjSquash,
  jjSplit,
  jjUndo,
  jjRedo,
  jjRestore,
  jjEdit,
  jjNext,
  jjPrev,
  jjGitFetch,
  jjGitPush,
  jjGitImport,
  jjGitExport,
  jjGitClone,
  jjObslog,
  jjOpLog,
  jjWorkspaceList,
  jjWorkspaceAdd,
  jjConfigGet,
  jjConfigSet,
  jjBisect,
  jjFileShow,
  jjTagList,
  jjTagCreate,
  jjSparse,
} from "../jj.js";
import { getStringArg, getNumberArg, getBooleanArg, getStringArrayArg } from "./arguments.js";
import { formatToolResult } from "./result.js";

type ToolResult = ReturnType<typeof formatToolResult>;

function guardError(text: string): ToolResult {
  return { content: [{ type: "text", text }], isError: true };
}

const RESERVED_PATH_PATTERN = /(^|[\\/])(\.git|\.jj)([\\/]|$)/;

function guardReservedPaths(args: Record<string, unknown> | undefined): ToolResult | null {
  if (!args) return null;
  const BLOCK_MSG =
    "⚠️ Safety block: Modifying or deleting .git or .jj directories is forbidden. " +
    "These directories contain the version control metadata for this project. " +
    "Deleting them would permanently destroy all history. " +
    "Use jj_undo, jj_op_log, or jj_sanity_check to diagnose and recover from issues instead.";

  for (const val of Object.values(args)) {
    if (typeof val === "string" && RESERVED_PATH_PATTERN.test(val)) {
      return guardError(BLOCK_MSG);
    }
    if (Array.isArray(val)) {
      for (const item of val) {
        if (typeof item === "string" && RESERVED_PATH_PATTERN.test(item)) {
          return guardError(BLOCK_MSG);
        }
      }
    }
  }
  return null;
}

async function confirmationGate(
  toolName: string,
  warningMessage: string,
  confirmed: boolean | undefined,
  server: Server
): Promise<ToolResult | null> {
  if (confirmed === true) return null;

  const caps = server.getClientCapabilities();
  if (caps?.elicitation?.form) {
    const result = await server.elicitInput({
      mode: "form",
      message: warningMessage,
      requestedSchema: {
        type: "object",
        properties: {
          confirmed: { type: "boolean", title: "Confirm execution", description: "I understand the risk and wish to proceed." },
        },
        required: ["confirmed"],
      },
    });
    if (result.action === "accept" && (result.content as Record<string, unknown>)?.confirmed === true) {
      return null;
    }
    return guardError(`❌ ${toolName} cancelled: confirmation declined or not provided.`);
  }

  return {
    content: [{
      type: "text",
      text: `⚠️ PRE-EXECUTION WARNING\n\n${warningMessage}\n\nTo proceed, re-call this tool with the same arguments plus \`confirmed: true\`.`,
    }],
    isError: true,
  };
}

export async function handleToolRequest(
  request: CallToolRequest,
  server: Server
): Promise<ToolResult> {
  const { name, arguments: args } = request.params;
  const cwd = getStringArg(args, "cwd");
  const confirmed = getBooleanArg(args, "confirmed");

  const pathGuard = guardReservedPaths(args as Record<string, unknown> | undefined);
  if (pathGuard) return pathGuard;

  try {
    let result;

    switch (name) {
      case "jj_status":
        result = jjStatus(cwd);
        break;

      case "jj_log":
        result = jjLog(getStringArg(args, "revset"), getNumberArg(args, "limit"), cwd);
        break;

      case "jj_diff":
        result = jjDiff(getStringArg(args, "revset"), cwd);
        break;

      case "jj_describe":
        result = jjDescribe(getStringArg(args, "message") ?? "", getStringArg(args, "revset"), cwd);
        break;

      case "jj_commit":
        result = jjCommit(getStringArg(args, "message") ?? "", cwd);
        break;

      case "jj_new":
        result = jjNew(getStringArg(args, "revset"), getStringArg(args, "message"), cwd);
        break;

      case "jj_abandon": {
        const abandonRevset = getStringArg(args, "revset");
        if (!abandonRevset || abandonRevset.trim() === "") {
          return guardError(
            "⚠️ Safety block: jj_abandon requires a non-empty 'revset'. Refusing to run without an explicit target to avoid accidental data loss."
          );
        }
        const gate = await confirmationGate(
          "jj_abandon",
          `⚠️ DESTRUCTIVE: Abandon commit '${abandonRevset}'? Its changes will be discarded and children will be rebased onto its parents. Use jj_undo to recover.`,
          confirmed,
          server
        );
        if (gate) return gate;
        result = jjAbandon(abandonRevset, cwd);
        break;
      }

      case "jj_rebase": {
        const rebaseSource = getStringArg(args, "source");
        const rebaseDest = getStringArg(args, "destination");
        if (!rebaseSource || rebaseSource.trim() === "") {
          return guardError("⚠️ Safety block: jj_rebase requires a non-empty 'source' revset.");
        }
        if (!rebaseDest || rebaseDest.trim() === "") {
          return guardError("⚠️ Safety block: jj_rebase requires a non-empty 'destination' revset.");
        }
        const gate = await confirmationGate(
          "jj_rebase",
          `⚠️ DESTRUCTIVE: Rebase '${rebaseSource}' onto '${rebaseDest}'? This rewrites the source commit and ALL its descendants. Use jj_undo to recover.`,
          confirmed,
          server
        );
        if (gate) return gate;
        result = jjRebase(rebaseSource, rebaseDest, cwd);
        break;
      }

      case "jj_bookmark_list":
        result = jjBookmarkList(cwd);
        break;

      case "jj_bookmark_create":
        result = jjBookmarkCreate(
          getStringArg(args, "name") ?? "",
          getStringArg(args, "revset"),
          cwd
        );
        break;

      case "jj_bookmark_delete": {
        const gate = await confirmationGate(
          "jj_bookmark_delete",
          `⚠️ CAUTION: Delete bookmark '${getStringArg(args, "name")}'? The local reference will be permanently removed. Commits only reachable via this bookmark may become harder to find.`,
          confirmed,
          server
        );
        if (gate) return gate;
        result = jjBookmarkDelete(getStringArg(args, "name") ?? "", cwd);
        break;
      }

      case "jj_sanity_check": {
        const version = getJjVersion();
        const repo = isJjRepo(cwd);
        if (!version) {
          return {
            content: [{ type: "text", text: "❌ Environment Error: 'jj' binary not found in PATH." }],
            isError: true,
          };
        }
        const messages = [`✅ Found ${version}`];
        if (repo) {
          messages.push("✅ Current directory is inside a valid jj repo.");
        } else {
          messages.push("⚠️ Current directory is NOT inside a jj repo.");
          messages.push("👉 Suggestion: Run 'jj git init --colocate' to start.");
        }
        return { content: [{ type: "text", text: messages.join("\n") }] };
      }

      case "jj_init":
        result = jjInit(cwd);
        break;

      case "jj_squash": {
        const gate = await confirmationGate(
          "jj_squash",
          `⚠️ DESTRUCTIVE: Squash commits? The source commit will be erased and its changes merged into the target. This rewrites history. Use jj_undo to recover.`,
          confirmed,
          server
        );
        if (gate) return gate;
        result = jjSquash(
          getStringArg(args, "from"),
          getStringArg(args, "into"),
          getStringArg(args, "message"),
          cwd
        );
        break;
      }

      case "jj_split": {
        const gate = await confirmationGate(
          "jj_split",
          `⚠️ HISTORY-REWRITING: Split revision '${getStringArg(args, "revset") ?? "@"}'? This rewrites the commit and changes its change ID. Use jj_undo to recover.`,
          confirmed,
          server
        );
        if (gate) return gate;
        result = jjSplit(
          getStringArg(args, "revset"),
          getBooleanArg(args, "interactive") ?? false,
          cwd
        );
        break;
      }

      case "jj_undo":
        result = jjUndo(cwd);
        break;

      case "jj_redo":
        result = jjRedo(cwd);
        break;

      case "jj_restore": {
        const restorePaths = getStringArrayArg(args, "paths");
        const restoreFrom = getStringArg(args, "from");
        const restoreTo = getStringArg(args, "to");
        if (!restorePaths?.length && !restoreFrom && !restoreTo) {
          return guardError(
            "⚠️ Safety block: jj_restore called with no arguments would restore ALL files in the working copy to the parent revision, discarding all current changes. Provide at least one of: 'paths', 'from', or 'to' to proceed."
          );
        }
        const pathsDesc = restorePaths?.length ? `paths: ${restorePaths.join(", ")}` : "all files";
        const gate = await confirmationGate(
          "jj_restore",
          `⚠️ DESTRUCTIVE: Restore ${pathsDesc} from revision '${restoreFrom ?? "@-"}'? Current changes to those files will be discarded. Use jj_undo to recover.`,
          confirmed,
          server
        );
        if (gate) return gate;
        result = jjRestore(restorePaths, restoreFrom, restoreTo, cwd);
        break;
      }

      case "jj_edit": {
        const gate = await confirmationGate(
          "jj_edit",
          `⚠️ CAUTION: Switch working copy to revision '${getStringArg(args, "revset") ?? "@"}'? Any uncommitted changes will be attached to this revision instead.`,
          confirmed,
          server
        );
        if (gate) return gate;
        result = jjEdit(getStringArg(args, "revset"), cwd);
        break;
      }

      case "jj_next":
        result = jjNext(getNumberArg(args, "amount"), cwd);
        break;

      case "jj_prev":
        result = jjPrev(getNumberArg(args, "amount"), cwd);
        break;

      case "jj_git_fetch":
        result = jjGitFetch(getStringArg(args, "remote"), cwd);
        break;

      case "jj_git_push": {
        const remote = getStringArg(args, "remote") ?? "origin";
        const bookmark = getStringArg(args, "bookmark");
        const gate = await confirmationGate(
          "jj_git_push",
          `⚠️ CAUTION: Push ${bookmark ? `bookmark '${bookmark}'` : "all bookmarks"} to remote '${remote}'? This publishes history to a shared remote and CANNOT be undone with jj_undo.`,
          confirmed,
          server
        );
        if (gate) return gate;
        result = jjGitPush(getStringArg(args, "remote"), bookmark, cwd);
        break;
      }

      case "jj_git_import":
        result = jjGitImport(cwd);
        break;

      case "jj_git_export": {
        const gate = await confirmationGate(
          "jj_git_export",
          `⚠️ CAUTION: Export jj state to Git? This overwrites Git refs to match jj and can affect tools reading the Git repo directly.`,
          confirmed,
          server
        );
        if (gate) return gate;
        result = jjGitExport(cwd);
        break;
      }

      case "jj_git_clone":
        result = jjGitClone(
          getStringArg(args, "url") ?? "",
          getStringArg(args, "destination"),
          cwd
        );
        break;

      case "jj_obslog":
        result = jjObslog(getStringArg(args, "revset"), getNumberArg(args, "limit"), cwd);
        break;

      case "jj_op_log":
        result = jjOpLog(getNumberArg(args, "limit"), cwd);
        break;

      case "jj_workspace_list":
        result = jjWorkspaceList(cwd);
        break;

      case "jj_workspace_add":
        result = jjWorkspaceAdd(
          getStringArg(args, "name") ?? "",
          getStringArg(args, "destination") ?? "",
          getStringArg(args, "revision"),
          cwd
        );
        break;

      case "jj_config_get":
        result = jjConfigGet(getStringArg(args, "name") ?? "", cwd);
        break;

      case "jj_config_set": {
        const rawScope = getStringArg(args, "scope");
        const scope: "user" | "repo" | "workspace" | undefined =
          rawScope === "user" || rawScope === "repo" || rawScope === "workspace"
            ? rawScope
            : undefined;
        const scopeWarning = scope === "user"
          ? " This uses 'user' scope and will affect ALL jj repositories for this user."
          : "";
        const gate = await confirmationGate(
          "jj_config_set",
          `⚠️ CAUTION: Set config '${getStringArg(args, "name")}' to '${getStringArg(args, "value")}'?${scopeWarning} Incorrect values can break jj behavior.`,
          confirmed,
          server
        );
        if (gate) return gate;
        result = jjConfigSet(
          getStringArg(args, "name") ?? "",
          getStringArg(args, "value") ?? "",
          scope,
          cwd
        );
        break;
      }

      case "jj_bisect":
        result = jjBisect(getStringArg(args, "range") ?? "", getStringArg(args, "command"), cwd);
        break;

      case "jj_file_show":
        result = jjFileShow(getStringArg(args, "path") ?? "", getStringArg(args, "revision"), cwd);
        break;

      case "jj_tag_list":
        result = jjTagList(cwd);
        break;

      case "jj_tag_create":
        result = jjTagCreate(getStringArg(args, "name") ?? "", getStringArg(args, "revision"), cwd);
        break;

      case "jj_sparse": {
        const sparseRemove = getStringArrayArg(args, "remove");
        if (sparseRemove?.length) {
          const gate = await confirmationGate(
            "jj_sparse",
            `⚠️ CAUTION: Remove sparse patterns [${sparseRemove.join(", ")}]? Files matching these patterns will be hidden from the working copy (not deleted, but invisible to jj).`,
            confirmed,
            server
          );
          if (gate) return gate;
        }
        result = jjSparse(
          getStringArrayArg(args, "add"),
          sparseRemove,
          getBooleanArg(args, "list"),
          cwd
        );
        break;
      }

      default:
        return {
          content: [{ type: "text", text: `Unknown tool: ${name}` }],
          isError: true,
        };
    }

    return formatToolResult(result);
  } catch (error) {
    return {
      content: [
        {
          type: "text",
          text: `Error executing ${name}: ${error instanceof Error ? error.message : String(error)}`,
        },
      ],
      isError: true,
    };
  }
}
