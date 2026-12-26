import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import fs from 'fs';
import { GoogleGenAI } from '@google/genai';
import {
  createRepository,
  enableGitHubPages,
  getCommitHistory,
  getRepoFile,
  listRepositories,
  normalizeDomain,
  putRepoFile,
  restoreWebsite,
  rollbackWebsite,
  setTopics,
  slugifyRepoName,
  testGitHubConnection,
  validateDomain,
  validateRepoName,
} from './shared/github.ts';
import {
  buildMasterGeneratorPrompt,
  stripHtmlCodeFences,
  WEBSITE_EDITOR_SYSTEM_PROMPT,
} from './shared/prompts.ts';
import type {
  ConfirmationActionType,
  PendingConfirmation,
  SitePreviewRef,
  StoredHistoryTurn,
  StyleRules,
  ToolActivity,
} from './shared/types.ts';

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-helium';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const app = express();
app.use(express.json({ limit: '6mb' }));

function extractToken(req: Request): string {
  const headerVal = req.headers['x-github-token'];
  if (typeof headerVal === 'string' && headerVal.trim()) {
    return headerVal.trim();
  }
  return '';
}

function extractOwner(req: Request): string {
  const headerVal = req.headers['x-github-username'];
  if (typeof headerVal === 'string' && headerVal.trim()) {
    return headerVal.trim();
  }
  return '';
}

function formatGeminiError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (/API_KEY_INVALID|403|PERMISSION_DENIED/i.test(msg)) {
    return 'Gemini API key is missing or invalid. Check Settings > Secrets in AI Studio.';
  }
  if (/RESOURCE_EXHAUSTED|429/i.test(msg)) {
    return 'Gemini rate limit reached. Please wait a moment and try again.';
  }
  return msg || 'An unexpected AI error occurred.';
}

async function generateWebsiteHtml(
  businessName: string,
  prompt: string,
  styleRules?: Partial<StyleRules>
): Promise<string> {
  const systemInstruction = buildMasterGeneratorPrompt(styleRules);
  const userPrompt = [
    `Business Name: ${businessName}`,
    `Requirements & Creative Brief: ${prompt}`,
    '',
    'Generate the complete, standalone, single-file index.html now. Output raw HTML only starting with <!doctype html>.',
  ].join('\n');

  const interaction = await ai.interactions.create({
    model: MODEL_NAME,
    system_instruction: systemInstruction,
    input: userPrompt,
    generation_config: {
      thinking_level: 'low',
    },
    store: false,
  });

  const raw = interaction.output_text ?? '';
  const html = stripHtmlCodeFences(raw);
  if (!html || !/<html[\s>]/i.test(html)) {
    throw new Error('AI did not return valid HTML5 markup. Please retry with more detail.');
  }
  return html;
}

async function editWebsiteHtml(
  existingHtml: string,
  editInstructions: string
): Promise<string> {
  const userPrompt = [
    'Update the following existing website index.html according to the edit instructions.',
    '',
    `EDIT INSTRUCTIONS:\n${editInstructions}`,
    '',
    `EXISTING index.html:\n${existingHtml}`,
    '',
    'Return the complete updated HTML5 document starting with <!doctype html>.',
  ].join('\n');

  const interaction = await ai.interactions.create({
    model: MODEL_NAME,
    system_instruction: WEBSITE_EDITOR_SYSTEM_PROMPT,
    input: userPrompt,
    generation_config: {
      thinking_level: 'low',
    },
    store: false,
  });

  const raw = interaction.output_text ?? '';
  const html = stripHtmlCodeFences(raw);
  if (!html || !/<html[\s>]/i.test(html)) {
    throw new Error('AI did not return valid updated HTML5 markup.');
  }
  return html;
}

async function deployNewSiteToGitHub(params: {
  token: string;
  repoName: string;
  businessName: string;
  prompt: string;
  styleRules?: Partial<StyleRules>;
}): Promise<{ owner: string; repoName: string; liveUrl: string; html: string }> {
  const slug = slugifyRepoName(params.repoName || params.businessName);
  const nameErr = validateRepoName(slug);
  if (nameErr) throw new Error(nameErr);

  // 1. Generate complete HTML
  const html = await generateWebsiteHtml(
    params.businessName,
    params.prompt,
    params.styleRules
  );

  // 2. Create public GitHub repo
  const created = await createRepository(
    params.token,
    slug,
    `${params.businessName} — Client website built with AgencyOS`
  );

  // 3. Tag with client-site topic
  await setTopics(params.token, created.owner, created.name, ['client-site']);

  // 4. Commit index.html
  await putRepoFile(
    params.token,
    created.owner,
    created.name,
    'index.html',
    html,
    `Launch ${params.businessName} website`
  );

  // 5. Enable GitHub Pages on main branch
  let liveUrl = `https://${created.owner}.github.io/${created.name}/`;
  try {
    liveUrl = await enableGitHubPages(
      params.token,
      created.owner,
      created.name,
      created.default_branch || 'main'
    );
  } catch (err) {
    // Pages enablement can occasionally fail briefly right after initial commit; keep computed URL
    console.warn('Pages enablement notice:', err instanceof Error ? err.message : err);
  }

  return {
    owner: created.owner,
    repoName: created.name,
    liveUrl,
    html,
  };
}

const AGENCY_TOOLS = [
  {
    type: 'function' as const,
    name: 'list_repositories',
    description:
      'Fetch all GitHub repositories for the connected account, distinguishing client websites (has_pages or topic client-site) from personal repos and identifying paused sites (topic paused).',
    parameters: {
      type: 'object',
      properties: {},
    },
  },
  {
    type: 'function' as const,
    name: 'create_and_host_website',
    description:
      'Generate a complete standalone single-file HTML5 website, create a new public GitHub repository, tag it client-site, commit index.html, and enable GitHub Pages.',
    parameters: {
      type: 'object',
      properties: {
        repoName: {
          type: 'string',
          description: 'Short lowercase hyphenated repository slug, e.g. iron-house-bhopal.',
        },
        businessName: {
          type: 'string',
          description: 'Official name of the client business, e.g. Iron House.',
        },
        prompt: {
          type: 'string',
          description: 'Detailed brief describing services, city, style, sections, and features.',
        },
      },
      required: ['repoName', 'businessName', 'prompt'],
    },
  },
  {
    type: 'function' as const,
    name: 'edit_website',
    description:
      'Fetch the current index.html of an existing client website repo, apply the requested AI edits, and commit the updated index.html back to GitHub.',
    parameters: {
      type: 'object',
      properties: {
        repoName: {
          type: 'string',
          description: 'Exact GitHub repository name (e.g. kabira-salon).',
        },
        editInstructions: {
          type: 'string',
          description: 'Clear description of changes to apply to the site.',
        },
      },
      required: ['repoName', 'editInstructions'],
    },
  },
  {
    type: 'function' as const,
    name: 'pause_website',
    description:
      'SAFETY LOCKED: Pause a client website by backing up index.html to backup.html, replacing it with a neutral maintenance page, and adding the paused topic. Always triggers a user Confirmation Card first.',
    parameters: {
      type: 'object',
      properties: {
        repoName: {
          type: 'string',
          description: 'Exact GitHub repository name to pause.',
        },
        reason: {
          type: 'string',
          description: 'Optional internal reason for pausing the website.',
        },
      },
      required: ['repoName'],
    },
  },
  {
    type: 'function' as const,
    name: 'restore_website',
    description:
      'Restore a paused client website from backup.html back to index.html and remove the paused topic.',
    parameters: {
      type: 'object',
      properties: {
        repoName: {
          type: 'string',
          description: 'Exact GitHub repository name to restore.',
        },
      },
      required: ['repoName'],
    },
  },
  {
    type: 'function' as const,
    name: 'set_custom_domain',
    description:
      'SAFETY LOCKED: Create or update the CNAME file in a repository root to attach a custom domain. Always triggers a user Confirmation Card first.',
    parameters: {
      type: 'object',
      properties: {
        repoName: {
          type: 'string',
          description: 'Exact GitHub repository name.',
        },
        domain: {
          type: 'string',
          description: 'Custom hostname without protocol, e.g. kabirassalon.com.',
        },
      },
      required: ['repoName', 'domain'],
    },
  },
  {
    type: 'function' as const,
    name: 'get_commit_history',
    description:
      'List the last 5 commits for index.html in a given repository so the user can inspect versions or roll back.',
    parameters: {
      type: 'object',
      properties: {
        repoName: {
          type: 'string',
          description: 'Exact GitHub repository name.',
        },
      },
      required: ['repoName'],
    },
  },
  {
    type: 'function' as const,
    name: 'rollback_website',
    description:
      'Restore index.html in a repository to a specific previous commit SHA.',
    parameters: {
      type: 'object',
      properties: {
        repoName: {
          type: 'string',
          description: 'Exact GitHub repository name.',
        },
        commitSha: {
          type: 'string',
          description: 'Commit SHA (full or 7-char prefix from get_commit_history) to restore.',
        },
      },
      required: ['repoName', 'commitSha'],
    },
  },
  {
    type: 'function' as const,
    name: 'delete_repository',
    description:
      'SAFETY LOCKED: Permanently delete a GitHub repository. Always triggers a user Confirmation Card first.',
    parameters: {
      type: 'object',
      properties: {
        repoName: {
          type: 'string',
          description: 'Exact GitHub repository name to permanently delete.',
        },
      },
      required: ['repoName'],
    },
  },
];

const SAFETY_LOCKED_ACTIONS = new Set<ConfirmationActionType>([
  'pause_website',
  'set_custom_domain',
  'delete_repository',
]);

async function resolveOwner(token: string, providedOwner: string): Promise<string> {
  if (providedOwner) return providedOwner;
  const profile = await testGitHubConnection(token);
  return profile.login;
}

async function resolveRepoMatch(
  token: string,
  ownerFallback: string,
  repoNameInput: string
): Promise<{ owner: string; name: string }> {
  const cleaned = repoNameInput.trim().toLowerCase();
  try {
    const repos = await listRepositories(token);
    const exact = repos.find(
      (r) => r.name.toLowerCase() === cleaned || r.full_name.toLowerCase() === cleaned
    );
    if (exact) return { owner: exact.owner, name: exact.name };

    // Soft fuzzy match on slug/substring for natural speech like "Kabira's" -> "kabira-salon"
    const tokenKey = cleaned.replace(/['’]s?$/i, '').replace(/[^a-z0-9]+/g, '');
    if (tokenKey.length >= 3) {
      const partial = repos.find((r) =>
        r.name.toLowerCase().replace(/[^a-z0-9]+/g, '').includes(tokenKey)
      );
      if (partial) return { owner: partial.owner, name: partial.name };
    }
  } catch {
    // Fall back to direct owner/repo
  }
  const owner = await resolveOwner(token, ownerFallback);
  return { owner, name: repoNameInput.trim() };
}

function buildManagerSystemInstruction(owner: string, hasToken: boolean): string {
  return [
    'You are AgencyOS Manager — a sharp, concise, proactive AI web agency operations manager helping the user run client websites hosted on GitHub Pages.',
    `Connected GitHub Account: ${hasToken ? owner || 'Connected (username resolved via token)' : 'NOT CONNECTED YET — advise user to add their GitHub Personal Access Token in the Settings tab when GitHub actions are requested.'}`,
    '',
    'STYLE & BEHAVIOR:',
    '- Respond in clean, crisp, plain-English prose (2-4 concise sentences or tight bullet points when listing repos or ideas).',
    '- Never invent repository names, URLs, or stats. Always call list_repositories first when the user asks about counts, live/paused statuses, or refers loosely to a client name (like "Kabira\'s").',
    '- For pause_website, set_custom_domain, and delete_repository, call the tool so the app displays a Confirmation Card — NEVER claim the action has already executed! Tell the user to review and tap Confirm in the card below.',
    '- When a site is created or edited, share the live URL and remind them they can tap Preview Site to inspect immediately while GitHub Pages publishes.',
    '- When asked for agency advice or website improvements, give concrete, high-impact recommendations (conversion copy, booking friction, mobile speed, SEO metadata, custom domains, retention retainers).',
  ].join('\n');
}

const TOOL_LABELS: Record<string, string> = {
  list_repositories: 'List Repositories',
  create_and_host_website: 'Create & Host Site',
  edit_website: 'Edit Website',
  pause_website: 'Prepare Pause Confirmation',
  restore_website: 'Restore Website',
  set_custom_domain: 'Prepare Domain Confirmation',
  get_commit_history: 'Fetch Commit History',
  rollback_website: 'Rollback Website',
  delete_repository: 'Prepare Delete Confirmation',
};

// Health Check
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true, service: 'AgencyOS' });
});

// Direct Website Generation (Create Tab)
app.post('/api/websites/generate', async (req: Request, res: Response) => {
  const token = extractToken(req);
  if (!token) {
    res.status(401).json({
      error: 'GitHub Personal Access Token is required. Connect your account in Settings.',
    });
    return;
  }

  const { businessName, repoName, prompt, styleRules } = req.body as {
    businessName?: string;
    repoName?: string;
    prompt?: string;
    styleRules?: Partial<StyleRules>;
  };

  if (!businessName?.trim() || !prompt?.trim()) {
    res.status(400).json({ error: 'Business name and website prompt are required.' });
    return;
  }

  try {
    const result = await deployNewSiteToGitHub({
      token,
      repoName: repoName?.trim() || businessName.trim(),
      businessName: businessName.trim(),
      prompt: prompt.trim(),
      styleRules,
    });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: formatGeminiError(err) });
  }
});

// Direct Website AI Edit (Sites Tab -> Edit with AI)
app.post('/api/websites/edit', async (req: Request, res: Response) => {
  const token = extractToken(req);
  const ownerHint = extractOwner(req);
  if (!token) {
    res.status(401).json({
      error: 'GitHub Personal Access Token is required. Connect your account in Settings.',
    });
    return;
  }

  const { repoName, owner, editInstructions } = req.body as {
    repoName?: string;
    owner?: string;
    editInstructions?: string;
  };

  if (!repoName?.trim() || !editInstructions?.trim()) {
    res.status(400).json({ error: 'Repository name and edit instructions are required.' });
    return;
  }

  try {
    const targetOwner = owner?.trim() || (await resolveOwner(token, ownerHint));
    const current = await getRepoFile(token, targetOwner, repoName.trim(), 'index.html');
    const updatedHtml = await editWebsiteHtml(current.content, editInstructions.trim());

    await putRepoFile(
      token,
      targetOwner,
      repoName.trim(),
      'index.html',
      updatedHtml,
      `AI edit: ${editInstructions.trim().slice(0, 72)}`,
      current.sha
    );

    res.json({
      owner: targetOwner,
      repoName: repoName.trim(),
      html: updatedHtml,
      liveUrl: `https://${targetOwner}.github.io/${repoName.trim()}/`,
    });
  } catch (err) {
    res.status(500).json({ error: formatGeminiError(err) });
  }
});

// Conversational AI Agency Manager (Manager Tab)
app.post('/api/chat', async (req: Request, res: Response) => {
  const token = extractToken(req);
  const ownerHint = extractOwner(req);
  const { message, history, styleRules } = req.body as {
    message?: string;
    history?: StoredHistoryTurn[];
    styleRules?: Partial<StyleRules>;
  };

  if (!message || !message.trim()) {
    res.status(400).json({ error: 'Message is required.' });
    return;
  }

  const systemInstruction = buildManagerSystemInstruction(ownerHint, Boolean(token));
  const toolActivities: ToolActivity[] = [];
  let pendingConfirmation: PendingConfirmation | undefined;
  let previewRef: SitePreviewRef | undefined;

  // Build stateless conversation input transcript from recent turns
  const inputSteps: Array<Record<string, unknown>> = [];
  const recentHistory = Array.isArray(history) ? history.slice(-10) : [];
  for (const turn of recentHistory) {
    if (!turn.text?.trim()) continue;
    inputSteps.push({
      type: turn.role === 'user' ? 'user_input' : 'model_output',
      content: [{ type: 'text', text: turn.text.trim() }],
    });
  }
  inputSteps.push({
    type: 'user_input',
    content: [{ type: 'text', text: message.trim() }],
  });

  try {
    let replyText = '';
    const maxRounds = 4;

    for (let round = 0; round < maxRounds; round++) {
      const interaction = await ai.interactions.create({
        model: MODEL_NAME,
        system_instruction: systemInstruction,
        input: inputSteps as never,
        tools: AGENCY_TOOLS,
        generation_config: {
          thinking_level: 'low',
        },
        store: false,
      });

      const steps = interaction.steps ?? [];
      const functionCalls = steps.filter(
        (step): step is Extract<typeof step, { type: 'function_call' }> =>
          step.type === 'function_call'
      );

      if (functionCalls.length === 0) {
        replyText = (interaction.output_text ?? '').trim();
        break;
      }

      inputSteps.push(...(steps as unknown as Array<Record<string, unknown>>));

      const resultSteps: Array<Record<string, unknown>> = [];

      for (const call of functionCalls) {
        const args = (call.arguments ?? {}) as Record<string, unknown>;
        const label = TOOL_LABELS[call.name] || call.name;

        let output: Record<string, unknown>;
        let ok = true;
        let summary = '';

        try {
          if (!token) {
            ok = false;
            summary = 'GitHub not connected';
            output = {
              error:
                'GitHub Personal Access Token is not configured. Ask the user to open Settings and connect their GitHub account.',
            };
          } else if (SAFETY_LOCKED_ACTIONS.has(call.name as ConfirmationActionType)) {
            const action = call.name as ConfirmationActionType;
            const rawRepo = String(args.repoName || '').trim();
            const resolved = await resolveRepoMatch(token, ownerHint, rawRepo);

            if (action === 'set_custom_domain') {
              const rawDomain = String(args.domain || '').trim();
              const domErr = validateDomain(rawDomain);
              if (domErr) {
                ok = false;
                summary = domErr;
                output = { error: domErr };
              } else {
                const domain = normalizeDomain(rawDomain);
                pendingConfirmation = {
                  id: `confirm-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                  action,
                  repoName: resolved.name,
                  owner: resolved.owner,
                  domain,
                  status: 'pending',
                };
                summary = `Awaiting confirmation to set ${domain} on ${resolved.name}`;
                output = {
                  status: 'awaiting_user_confirmation',
                  action,
                  repoName: resolved.name,
                  owner: resolved.owner,
                  domain,
                  note: 'A Confirm/Cancel card has been shown to the user. DO NOT claim this action is complete yet.',
                };
              }
            } else {
              const reason =
                typeof args.reason === 'string' && args.reason.trim()
                  ? args.reason.trim()
                  : undefined;
              pendingConfirmation = {
                id: `confirm-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                action,
                repoName: resolved.name,
                owner: resolved.owner,
                reason,
                status: 'pending',
              };
              summary =
                action === 'pause_website'
                  ? `Awaiting confirmation to pause ${resolved.name}`
                  : `Awaiting confirmation to delete ${resolved.name}`;
              output = {
                status: 'awaiting_user_confirmation',
                action,
                repoName: resolved.name,
                owner: resolved.owner,
                reason,
                note: 'A Confirm/Cancel card has been shown to the user. DO NOT claim this action is complete yet.',
              };
            }
          } else if (call.name === 'list_repositories') {
            const repos = await listRepositories(token);
            const clientSites = repos.filter((r) => r.isClientSite);
            const paused = clientSites.filter((r) => r.isPaused);
            summary = `${repos.length} repos (${clientSites.length} client sites, ${paused.length} paused)`;
            output = {
              totalRepositories: repos.length,
              clientSitesCount: clientSites.length,
              pausedCount: paused.length,
              personalReposCount: repos.length - clientSites.length,
              repositories: repos.map((r) => ({
                name: r.name,
                owner: r.owner,
                type: r.isClientSite ? 'client-site' : 'personal',
                status: r.isPaused ? 'paused' : 'live',
                pagesUrl: r.has_pages || r.isClientSite ? r.pagesUrl : null,
                topics: r.topics,
                updated_at: r.updated_at,
              })),
            };
          } else if (call.name === 'create_and_host_website') {
            const businessName = String(args.businessName || '').trim();
            const repoName = String(args.repoName || businessName).trim();
            const prompt = String(args.prompt || '').trim();
            const created = await deployNewSiteToGitHub({
              token,
              repoName,
              businessName,
              prompt,
              styleRules,
            });
            previewRef = {
              repoName: created.repoName,
              owner: created.owner,
              liveUrl: created.liveUrl,
              html: created.html,
              newlyCreated: true,
            };
            summary = `Deployed ${created.repoName}`;
            output = {
              status: 'deployed',
              owner: created.owner,
              repoName: created.repoName,
              liveUrl: created.liveUrl,
              note: 'GitHub Pages has been enabled; live publishing may take 30-60 seconds, and a Preview button is shown.',
            };
          } else if (call.name === 'edit_website') {
            const rawRepo = String(args.repoName || '').trim();
            const instructions = String(args.editInstructions || '').trim();
            const resolved = await resolveRepoMatch(token, ownerHint, rawRepo);
            const current = await getRepoFile(token, resolved.owner, resolved.name, 'index.html');
            const updatedHtml = await editWebsiteHtml(current.content, instructions);
            await putRepoFile(
              token,
              resolved.owner,
              resolved.name,
              'index.html',
              updatedHtml,
              `AI edit: ${instructions.slice(0, 72)}`,
              current.sha
            );
            const liveUrl = `https://${resolved.owner}.github.io/${resolved.name}/`;
            previewRef = {
              repoName: resolved.name,
              owner: resolved.owner,
              liveUrl,
              html: updatedHtml,
            };
            summary = `Updated ${resolved.name}`;
            output = {
              status: 'updated',
              owner: resolved.owner,
              repoName: resolved.name,
              liveUrl,
            };
          } else if (call.name === 'restore_website') {
            const rawRepo = String(args.repoName || '').trim();
            const resolved = await resolveRepoMatch(token, ownerHint, rawRepo);
            const restored = await restoreWebsite(token, resolved.owner, resolved.name);
            const liveUrl = `https://${resolved.owner}.github.io/${resolved.name}/`;
            previewRef = {
              repoName: resolved.name,
              owner: resolved.owner,
              liveUrl,
              html: restored.html,
              isPaused: false,
            };
            summary = `Restored ${resolved.name}`;
            output = {
              status: 'restored',
              owner: resolved.owner,
              repoName: resolved.name,
              liveUrl,
            };
          } else if (call.name === 'get_commit_history') {
            const rawRepo = String(args.repoName || '').trim();
            const resolved = await resolveRepoMatch(token, ownerHint, rawRepo);
            const commits = await getCommitHistory(token, resolved.owner, resolved.name);
            summary = `Found ${commits.length} commits for ${resolved.name}`;
            output = {
              owner: resolved.owner,
              repoName: resolved.name,
              commits,
            };
          } else if (call.name === 'rollback_website') {
            const rawRepo = String(args.repoName || '').trim();
            const commitSha = String(args.commitSha || '').trim();
            const resolved = await resolveRepoMatch(token, ownerHint, rawRepo);
            const rolled = await rollbackWebsite(token, resolved.owner, resolved.name, commitSha);
            const liveUrl = `https://${resolved.owner}.github.io/${resolved.name}/`;
            previewRef = {
              repoName: resolved.name,
              owner: resolved.owner,
              liveUrl,
              html: rolled.html,
            };
            summary = `Rolled back ${resolved.name} to ${rolled.restoredSha}`;
            output = {
              status: 'rolled_back',
              owner: resolved.owner,
              repoName: resolved.name,
              restoredSha: rolled.restoredSha,
              liveUrl,
            };
          } else {
            ok = false;
            summary = `Unknown tool: ${call.name}`;
            output = { error: `Unknown tool ${call.name}` };
          }
        } catch (toolErr) {
          ok = false;
          const errMsg = toolErr instanceof Error ? toolErr.message : String(toolErr);
          summary = errMsg.slice(0, 120);
          output = { error: errMsg };
        }

        toolActivities.push({
          name: call.name,
          label,
          summary,
          ok,
        });

        resultSteps.push({
          type: 'function_result',
          call_id: call.id,
          name: call.name,
          result: JSON.stringify(output),
        });
      }

      inputSteps.push(...resultSteps);
    }

    if (!replyText && pendingConfirmation) {
      replyText = `Please review the confirmation card below before I proceed with **${pendingConfirmation.repoName}**.`;
    } else if (!replyText) {
      replyText = 'Done. Let me know what you would like to do next.';
    }

    res.json({
      reply: replyText,
      toolActivities,
      confirmation: pendingConfirmation,
      previewRef,
    });
  } catch (err) {
    res.status(500).json({ error: formatGeminiError(err) });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AgencyOS server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start AgencyOS server:', err);
  process.exit(1);
});
