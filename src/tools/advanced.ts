import type { Tool } from "./core.js";

export const advancedTools: Tool[] = [
  {
    name: "jj_sanity_check",
    description:
      "Verify the Jujutsu environment is set up correctly. Use this tool to verify the Jujutsu environment if other tools are failing. NEVER delete or modify .git or .jj directories to fix issues — these contain all version control history and deleting them would permanently destroy the project. Use this tool, jj_undo, or jj_op_log to diagnose and recover instead.",
    inputSchema: {
      type: "object",
      properties: {
        cwd: {
          type: "string",
          description: "Working directory to check (optional)",
        },
      },
      required: [],
    },
  },
  {
    name: "jj_init",
    description:
      "Initialize a new Jujutsu repository in the current directory (colocated with Git).",
    inputSchema: {
      type: "object",
      properties: {
        cwd: {
          type: "string",
          description: "The directory to initialize in (optional)",
        },
      },
      required: [],
    },
  },
  {
    name: "jj_squash",
    description:
      "⚠️ DESTRUCTIVE: Squash (combine) changes from one revision into another, erasing the source commit. Default: squashes @ into @-. This rewrites history — use jj_undo to recover if needed. You will be asked to confirm before execution; pass confirmed: true to skip the gate once you have reviewed the risk.",
    inputSchema: {
      type: "object",
      properties: {
        from: {
          type: "string",
          description: "Revision to squash from (default: @)",
        },
        into: {
          type: "string",
          description: "Revision to squash into (default: @-)",
        },
        message: {
          type: "string",
          description: "New message for squashed commit",
        },
        confirmed: {
          type: "boolean",
          description: "Set to true to confirm you understand this is destructive and wish to proceed.",
        },
        cwd: {
          type: "string",
          description: "Working directory (optional)",
        },
      },
      required: [],
    },
  },
  {
    name: "jj_split",
    description:
      "⚠️ HISTORY-REWRITING: Split a revision into two. Interactively select changes for the first commit. This rewrites the target commit and changes its change ID. Use jj_undo to recover if needed. You will be asked to confirm before execution; pass confirmed: true to skip the gate once you have reviewed the risk.",
    inputSchema: {
      type: "object",
      properties: {
        revset: {
          type: "string",
          description: "Revision to split (default: @)",
        },
        interactive: {
          type: "boolean",
          description: "Use interactive picker (default: true)",
        },
        confirmed: {
          type: "boolean",
          description: "Set to true to confirm you understand this is destructive and wish to proceed.",
        },
        cwd: {
          type: "string",
          description: "Working directory (optional)",
        },
      },
      required: [],
    },
  },
  {
    name: "jj_undo",
    description: "Undo the last operation (jj undo).",
    inputSchema: {
      type: "object",
      properties: {
        cwd: {
          type: "string",
          description: "Working directory (optional)",
        },
      },
      required: [],
    },
  },
  {
    name: "jj_redo",
    description: "Redo the most recently undone operation",
    inputSchema: {
      type: "object",
      properties: {
        cwd: {
          type: "string",
          description: "Working directory (optional)",
        },
      },
      required: [],
    },
  },
  {
    name: "jj_restore",
    description:
      "⚠️ DESTRUCTIVE: Restore files from another revision. Resets specified paths to their state in the source revision. WARNING: Omitting 'paths' restores ALL files in the working copy, discarding all current changes. Use jj_undo to recover if needed. You will be asked to confirm before execution; pass confirmed: true to skip the gate once you have reviewed the risk.",
    inputSchema: {
      type: "object",
      properties: {
        paths: {
          type: "array",
          items: { type: "string" },
          description: "Paths to restore (default: all)",
        },
        from: {
          type: "string",
          description: "Source revision to restore from (default: @-)",
        },
        to: {
          type: "string",
          description: "Destination revision to restore into (default: @)",
        },
        confirmed: {
          type: "boolean",
          description: "Set to true to confirm you understand this is destructive and wish to proceed.",
        },
        cwd: {
          type: "string",
          description: "Working directory (optional)",
        },
      },
      required: [],
    },
  },
  {
    name: "jj_edit",
    description:
      "⚠️ CAUTION: Edit a specific revision. Sets the working copy to the specified revision — any uncommitted changes in the current working copy will be attached to the new revision. Verify with jj_status before using. You will be asked to confirm before execution; pass confirmed: true to skip the gate once you have reviewed the risk.",
    inputSchema: {
      type: "object",
      properties: {
        revset: {
          type: "string",
          description: "Revision to edit (default: @)",
        },
        confirmed: {
          type: "boolean",
          description: "Set to true to confirm you understand this is destructive and wish to proceed.",
        },
        cwd: {
          type: "string",
          description: "Working directory (optional)",
        },
      },
      required: [],
    },
  },
  {
    name: "jj_next",
    description: "Move the working copy commit to the next child revision",
    inputSchema: {
      type: "object",
      properties: {
        amount: {
          type: "number",
          description: "How many commits to move forward (default: 1)",
        },
        cwd: {
          type: "string",
          description: "Working directory (optional)",
        },
      },
      required: [],
    },
  },
  {
    name: "jj_prev",
    description: "Move the working copy commit to the previous parent revision",
    inputSchema: {
      type: "object",
      properties: {
        amount: {
          type: "number",
          description: "How many commits to move backward (default: 1)",
        },
        cwd: {
          type: "string",
          description: "Working directory (optional)",
        },
      },
      required: [],
    },
  },
];
