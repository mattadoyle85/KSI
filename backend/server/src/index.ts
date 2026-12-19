// KSI backend entry point. Wires middleware + routes and starts listening.
// Run order matters: the Stripe webhook needs the RAW body, so it is mounted
// before express.json().
import express from "express";
import cors from "cors";
import { env } from "./env.js";
import { errorHandler } from "./http.js";
import { stripeWebhookHandler } from "./routes/webhooks.js";
import { cloudflareStreamWebhookHandler } from "./routes/cloudflareWebhook.js";
import { meRouter } from "./routes/me.js";
import { charitiesRouter } from "./routes/charities.js";
import { campaignsRouter } from "./routes/campaigns.js";
import { givingRouter } from "./routes/giving.js";
import { paymentsRouter } from "./routes/payments.js";
import { connectRouter } from "./routes/connect.js";
import { adminRouter } from "./routes/admin.js";
import { mediaRouter } from "./routes/media.js";
import { postsRouter } from "./routes/posts.js";
import { discoverRouter } from "./routes/discover.js";
import { notificationsRouter } from "./routes/notifications.js";
import { conversationsRouter } from "./routes/conversations.js";
import { streamsRouter } from "./routes/streams.js";
import { withdrawalsRouter } from "./routes/withdrawals.js";
import { payoutsRouter } from "./routes/payouts.js";
import { statsRouter } from "./routes/stats.js";
import { initRealtime } from "./realtime.js";

const app = express();

app.use(
  cors({
    origin: env.appOrigins.length ? env.appOrigins : true,
    credentials: true,
  })
);

// Health check (used by Render). No auth, no DB dependency beyond process up.
app.get("/health", (_req, res) => {
  res.json({ ok: true, service: "ksi-server", time: new Date().toISOString() });
});

// Webhooks FIRST, with a raw body parser scoped to each route (signatures are
// verified against the unparsed bytes).
app.post("/webhooks/stripe", express.raw({ type: "application/json" }), stripeWebhookHandler);
app.post("/webhooks/cloudflare-stream", express.raw({ type: "application/json" }), cloudflareStreamWebhookHandler);

// JSON for everything else.
app.use(express.json({ limit: "1mb" }));

// Feature routers.
app.use(meRouter);
app.use(charitiesRouter);
app.use(campaignsRouter);
app.use(givingRouter);
app.use(paymentsRouter);
app.use(connectRouter);
app.use(adminRouter);
app.use(mediaRouter);
app.use(postsRouter);
app.use(discoverRouter);
app.use(notificationsRouter);
app.use(conversationsRouter);
app.use(streamsRouter);
app.use(withdrawalsRouter);
app.use(payoutsRouter);
app.use(statsRouter);

// 404 + error handler.
app.use((_req, res) => res.status(404).json({ error: "not found" }));
app.use(errorHandler);

const server = app.listen(env.port, () => {
  console.log(`[ksi-server] listening on :${env.port} (origins: ${env.appOrigins.join(", ") || "*"})`);
});

// Attach the realtime (WebSocket) layer to the same HTTP server, at /ws.
initRealtime(server);
