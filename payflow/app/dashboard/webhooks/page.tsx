"use client";

import { useState, useEffect } from "react";
import { toast } from "sonner";
import { useSupabase } from "@/components/providers/SupabaseProvider";
import { Button, Card, Input } from "@/components/ui";
import { StatusBadge } from "@/components/ui/StatusBadge";

interface Webhook {
  id: string;
  url: string;
  description: string | null;
  secret?: string; // Only present on creation
  events: string[];
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

const AVAILABLE_EVENTS = [
  { id: "payment.created", label: "Payment Created", description: "When a checkout session is created" },
  { id: "payment.pending", label: "Payment Pending", description: "When payment is awaiting confirmation" },
  { id: "payment.completed", label: "Payment Completed", description: "When payment is fully confirmed" },
  { id: "payment.failed", label: "Payment Failed", description: "When payment fails or expires" },
  { id: "payment.overpaid", label: "Overpaid", description: "When customer pays more than required" },
  { id: "payment.underpaid", label: "Underpaid", description: "When customer pays less than required" },
];

export default function WebhooksPage() {
  const { user, isLoading: isAuthLoading } = useSupabase();
  const [webhooks, setWebhooks] = useState<Webhook[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newWebhookUrl, setNewWebhookUrl] = useState("");
  const [newWebhookDescription, setNewWebhookDescription] = useState("");
  const [newWebhookEvents, setNewWebhookEvents] = useState<string[]>(["payment.completed", "payment.failed"]);
  const [newlyCreatedWebhook, setNewlyCreatedWebhook] = useState<Webhook | null>(null);

  useEffect(() => {
    if (user) {
      loadWebhooks();
    }
  }, [user]);

  const loadWebhooks = async () => {
    setIsLoading(true);
    try {
      const response = await fetch("/api/v1/webhooks");
      const data = await response.json();
      if (response.ok) {
        setWebhooks(data.data || []);
      } else {
        toast.error(data.error || "Failed to load webhooks");
      }
    } catch (err) {
      toast.error("Failed to load webhooks");
    } finally {
      setIsLoading(false);
    }
  };

  const createWebhook = async () => {
    if (!newWebhookUrl.trim()) {
      toast.error("Please enter a webhook URL");
      return;
    }

    try {
      new URL(newWebhookUrl);
    } catch {
      toast.error("Please enter a valid URL");
      return;
    }

    if (newWebhookEvents.length === 0) {
      toast.error("Please select at least one event");
      return;
    }

    setIsCreating(true);
    try {
      const response = await fetch("/api/v1/webhooks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: newWebhookUrl,
          description: newWebhookDescription || null,
          events: newWebhookEvents,
        }),
      });

      const data = await response.json();

      if (response.ok) {
        setNewlyCreatedWebhook(data);
        toast.success("Webhook created successfully!");
        loadWebhooks();
        setNewWebhookUrl("");
        setNewWebhookDescription("");
        setNewWebhookEvents(["payment.completed", "payment.failed"]);
        setShowCreateModal(false);
      } else {
        toast.error(data.error || "Failed to create webhook");
      }
    } catch (err) {
      toast.error("Failed to create webhook");
    } finally {
      setIsCreating(false);
    }
  };

  const deleteWebhook = async (webhookId: string) => {
    if (!confirm("Are you sure you want to delete this webhook?")) {
      return;
    }

    try {
      const response = await fetch(`/api/v1/webhooks?id=${webhookId}`, {
        method: "DELETE",
      });

      if (response.ok) {
        toast.success("Webhook deleted");
        loadWebhooks();
      } else {
        const data = await response.json();
        toast.error(data.error || "Failed to delete webhook");
      }
    } catch (err) {
      toast.error("Failed to delete webhook");
    }
  };

  const toggleWebhook = async (webhookId: string, isActive: boolean) => {
    try {
      const response = await fetch("/api/v1/webhooks", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: webhookId, is_active: !isActive }),
      });

      if (response.ok) {
        toast.success(isActive ? "Webhook disabled" : "Webhook enabled");
        loadWebhooks();
      } else {
        const data = await response.json();
        toast.error(data.error || "Failed to update webhook");
      }
    } catch (err) {
      toast.error("Failed to update webhook");
    }
  };

  const toggleEvent = (eventId: string) => {
    setNewWebhookEvents((prev) =>
      prev.includes(eventId) ? prev.filter((e) => e !== eventId) : [...prev, eventId]
    );
  };

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast.success(`${label} copied to clipboard`);
  };

  if (isAuthLoading) {
    return (
      <div className="space-y-8">
        <div className="animate-fadeIn">
          <h1 className="text-display-sm font-bold text-text-primary">Webhooks</h1>
          <p className="text-text-secondary mt-1">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between animate-fadeIn">
        <div>
          <h1 className="text-display-sm font-bold text-text-primary">Webhooks</h1>
          <p className="text-text-secondary mt-1">
            Receive real-time notifications when payment events occur
          </p>
        </div>
        <Button onClick={() => setShowCreateModal(true)}>
          Add Webhook
        </Button>
      </div>

      {/* Newly Created Webhook Alert */}
      {newlyCreatedWebhook && newlyCreatedWebhook.secret && (
        <Card className="animate-fadeIn border-2 border-warning bg-warning-muted">
          <div className="flex items-start gap-4">
            <div className="w-10 h-10 rounded-xl bg-warning/20 flex items-center justify-center flex-shrink-0">
              <svg className="w-5 h-5 text-warning" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </div>
            <div className="flex-1">
              <h3 className="font-semibold text-warning mb-2">Save Your Webhook Secret Now!</h3>
              <p className="text-sm text-warning/80 mb-4">
                Use this secret to verify webhook signatures in your application.
              </p>

              <div>
                <label className="text-xs text-warning/60 uppercase tracking-wide">Webhook Secret</label>
                <div className="flex items-center gap-2 mt-1">
                  <code className="flex-1 p-2 rounded bg-bg-primary text-sm font-mono text-text-primary break-all">
                    {newlyCreatedWebhook.secret}
                  </code>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => copyToClipboard(newlyCreatedWebhook.secret!, "Webhook secret")}
                  >
                    Copy
                  </Button>
                </div>
              </div>

              <Button
                className="mt-4"
                variant="secondary"
                onClick={() => setNewlyCreatedWebhook(null)}
              >
                I&apos;ve Saved My Secret
              </Button>
            </div>
          </div>
        </Card>
      )}

      {/* Webhooks List */}
      <Card className="animate-fadeIn delay-100">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-accent-muted flex items-center justify-center">
              <svg className="w-5 h-5 text-accent" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M13.19 8.688a4.5 4.5 0 011.242 7.244l-4.5 4.5a4.5 4.5 0 01-6.364-6.364l1.757-1.757m13.35-.622l1.757-1.757a4.5 4.5 0 00-6.364-6.364l-4.5 4.5a4.5 4.5 0 001.242 7.244" />
              </svg>
            </div>
            <div>
              <h2 className="text-lg font-semibold text-text-primary">Webhook Endpoints</h2>
              <p className="text-sm text-text-muted">{webhooks.length} endpoint{webhooks.length !== 1 ? 's' : ''}</p>
            </div>
          </div>
          <button
            onClick={loadWebhooks}
            disabled={isLoading}
            className="p-2 rounded-lg hover:bg-bg-tertiary transition-colors text-text-muted hover:text-text-primary disabled:opacity-50"
          >
            <svg className={`w-5 h-5 ${isLoading ? 'animate-spin' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99" />
            </svg>
          </button>
        </div>

        {isLoading ? (
          <div className="space-y-4">
            {[1, 2].map((i) => (
              <div key={i} className="h-24 bg-bg-tertiary rounded-xl animate-shimmer" />
            ))}
          </div>
        ) : webhooks.length === 0 ? (
          <div className="text-center py-12">
            <div className="w-16 h-16 rounded-2xl bg-bg-tertiary flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8 text-text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M13.19 8.688a4.5 4.5 0 011.242 7.244l-4.5 4.5a4.5 4.5 0 01-6.364-6.364l1.757-1.757m13.35-.622l1.757-1.757a4.5 4.5 0 00-6.364-6.364l-4.5 4.5a4.5 4.5 0 001.242 7.244" />
              </svg>
            </div>
            <p className="text-text-secondary font-medium">No webhooks configured</p>
            <p className="text-sm text-text-muted mt-1">Add a webhook to receive payment notifications</p>
          </div>
        ) : (
          <div className="space-y-4">
            {webhooks.map((webhook) => (
              <div
                key={webhook.id}
                className={`p-4 rounded-xl border-2 transition-all ${
                  webhook.is_active ? 'border-border' : 'border-border bg-bg-tertiary/50 opacity-60'
                }`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-2">
                      <code className="font-mono text-sm text-text-primary truncate">{webhook.url}</code>
                      {!webhook.is_active && (
                        <StatusBadge status="expired" size="sm">Disabled</StatusBadge>
                      )}
                    </div>

                    {webhook.description && (
                      <p className="text-sm text-text-muted mb-2">{webhook.description}</p>
                    )}

                    <div className="flex flex-wrap gap-2">
                      {webhook.events.map((event) => (
                        <span
                          key={event}
                          className="px-2 py-1 text-xs rounded-lg bg-bg-tertiary text-text-muted"
                        >
                          {event}
                        </span>
                      ))}
                    </div>

                    <div className="text-xs text-text-muted mt-3">
                      Created {new Date(webhook.created_at).toLocaleDateString()}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => toggleWebhook(webhook.id, webhook.is_active)}
                    >
                      {webhook.is_active ? "Disable" : "Enable"}
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => deleteWebhook(webhook.id)}
                    >
                      Delete
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Webhook Verification Guide */}
      <Card className="animate-fadeIn delay-200">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-cyan-muted flex items-center justify-center">
            <svg className="w-5 h-5 text-cyan" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
            </svg>
          </div>
          <div>
            <h2 className="text-lg font-semibold text-text-primary">Verify Webhook Signatures</h2>
            <p className="text-sm text-text-muted">Ensure webhooks are from PayFlow</p>
          </div>
        </div>

        <div className="bg-bg-tertiary rounded-xl p-4 font-mono text-sm overflow-x-auto">
          <pre className="text-text-secondary">
{`// Node.js example
const crypto = require('crypto');

function verifyWebhookSignature(payload, signature, secret) {
  const parts = signature.split(',');
  const timestamp = parts.find(p => p.startsWith('t=')).split('=')[1];
  const sig = parts.find(p => p.startsWith('v1=')).split('=')[1];

  const signedPayload = timestamp + '.' + payload;
  const expected = crypto
    .createHash('sha256')
    .update(signedPayload + secret)
    .digest('hex');

  return sig === expected;
}

// In your webhook handler
app.post('/webhooks/payflow', (req, res) => {
  const signature = req.headers['x-payflow-signature'];
  const isValid = verifyWebhookSignature(
    JSON.stringify(req.body),
    signature,
    process.env.PAYFLOW_WEBHOOK_SECRET
  );

  if (!isValid) {
    return res.status(401).send('Invalid signature');
  }

  // Process the webhook...
  res.status(200).send('OK');
});`}
          </pre>
        </div>
      </Card>

      {/* Create Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <Card className="w-full max-w-lg animate-fadeIn max-h-[90vh] overflow-y-auto">
            <h2 className="text-xl font-semibold text-text-primary mb-4">Add Webhook Endpoint</h2>

            <div className="space-y-4">
              <Input
                label="Endpoint URL"
                placeholder="https://your-site.com/webhooks/payflow"
                value={newWebhookUrl}
                onChange={(e) => setNewWebhookUrl(e.target.value)}
                hint="Must use HTTPS for production"
              />

              <Input
                label="Description (optional)"
                placeholder="e.g., Production webhook"
                value={newWebhookDescription}
                onChange={(e) => setNewWebhookDescription(e.target.value)}
              />

              <div>
                <label className="block text-sm font-medium text-text-secondary mb-2">Events to Subscribe</label>
                <div className="space-y-2">
                  {AVAILABLE_EVENTS.map((event) => (
                    <div
                      key={event.id}
                      onClick={() => toggleEvent(event.id)}
                      className={`p-3 rounded-xl border-2 cursor-pointer transition-all ${
                        newWebhookEvents.includes(event.id)
                          ? "border-accent bg-accent-muted"
                          : "border-border hover:border-border-hover"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-all ${
                            newWebhookEvents.includes(event.id)
                              ? "border-accent bg-accent"
                              : "border-text-muted"
                          }`}
                        >
                          {newWebhookEvents.includes(event.id) && (
                            <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                            </svg>
                          )}
                        </div>
                        <div>
                          <div className="font-medium text-text-primary">{event.label}</div>
                          <div className="text-xs text-text-muted">{event.description}</div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 mt-6">
              <Button variant="secondary" onClick={() => setShowCreateModal(false)}>
                Cancel
              </Button>
              <Button onClick={createWebhook} loading={isCreating}>
                Create Webhook
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
