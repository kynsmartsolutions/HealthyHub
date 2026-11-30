import { useEffect, useState, useCallback } from "react";
import { shopSupabase as supabase } from "../../../lib/supabase";
import { messageFromError } from "../../../lib/portalAuth";
import { useToast } from "../../../context/ToastContext";
import type { PortalShop } from "../../../types/portal";
import type { ShopSupportTicket, SupportTicketMessage } from "../../../types/database";
import { Icon } from "./ui";

interface Props {
  shop: PortalShop;
}

export function SupportTicketsView({ shop }: Props) {
  const { notify } = useToast();
  const [tickets, setTickets] = useState<ShopSupportTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState<ShopSupportTicket | null>(null);
  const [messages, setMessages] = useState<SupportTicketMessage[]>([]);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [replyText, setReplyText] = useState("");
  const [sendingReply, setSendingReply] = useState(false);

  const [form, setForm] = useState<{
    subject: string;
    category: ShopSupportTicket["category"];
    priority: ShopSupportTicket["priority"];
    description: string;
  }>({
    subject: "",
    category: "technical",
    priority: "medium",
    description: "",
  });

  const loadTickets = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("shop_support_tickets")
        .select("*")
        .eq("shop_id", shop.id)
        .order("created_at", { ascending: false });

      if (error) throw error;
      if (data) {
        setTickets(
          data.map((row) => ({
            id: row.id,
            shopId: row.shop_id,
            ticketNumber: row.ticket_number,
            subject: row.subject,
            category: row.category as ShopSupportTicket["category"],
            priority: row.priority as ShopSupportTicket["priority"],
            status: row.status as ShopSupportTicket["status"],
            createdAt: row.created_at,
            updatedAt: row.updated_at,
          }))
        );
      }
    } catch (err: unknown) {
      notify(messageFromError(err, "Failed to load support tickets."), "warning");
    } finally {
      setLoading(false);
    }
  }, [shop.id, notify]);

  useEffect(() => {
    void loadTickets();
  }, [loadTickets]);

  const loadTicketMessages = async (ticket: ShopSupportTicket) => {
    setSelectedTicket(ticket);
    setMessagesLoading(true);
    try {
      const { data, error } = await supabase
        .from("support_ticket_messages")
        .select("*")
        .eq("ticket_id", ticket.id)
        .order("created_at", { ascending: true });

      if (error) throw error;
      setMessages(
        (data || []).map((row) => ({
          id: row.id,
          ticketId: row.ticket_id,
          senderId: row.sender_id,
          senderName: row.sender_name,
          senderRole: row.sender_role as "shop_owner" | "admin",
          message: row.message,
          attachments: (row.attachments as string[]) || [],
          createdAt: row.created_at,
        }))
      );
    } catch (err: unknown) {
      notify(messageFromError(err, "Could not load ticket messages."), "warning");
    } finally {
      setMessagesLoading(false);
    }
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.subject.trim() || !form.description.trim()) {
      notify("Subject and description are required.", "info");
      return;
    }

    try {
      const ticketNumber = `TICK-${Math.floor(100000 + Math.random() * 900000)}`;
      const { data: ticket, error: ticketErr } = await supabase
        .from("shop_support_tickets")
        .insert({
          shop_id: shop.id,
          ticket_number: ticketNumber,
          subject: form.subject.trim(),
          category: form.category,
          priority: form.priority,
          status: "open",
        })
        .select()
        .single();

      if (ticketErr || !ticket) throw ticketErr;

      const { error: messageError } = await supabase.from("support_ticket_messages").insert({
        ticket_id: ticket.id,
        sender_role: "shop_owner",
        sender_name: shop.name,
        message: form.description.trim(),
      });

      if (messageError) throw messageError;

      notify(`Support ticket #${ticketNumber} created.`, "success");
      setCreateModalOpen(false);
      setForm({ subject: "", category: "technical", priority: "medium", description: "" });
      void loadTickets();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to create support ticket.";
      notify(msg, "warning");
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket || !replyText.trim()) return;

    setSendingReply(true);
    try {
      const { error } = await supabase.from("support_ticket_messages").insert({
        ticket_id: selectedTicket.id,
        sender_role: "shop_owner",
        sender_name: shop.name,
        message: replyText.trim(),
      });

      if (error) throw error;
      setReplyText("");
      void loadTicketMessages(selectedTicket);
      notify("Reply sent to HealthyHub support.", "success");
    } catch (err: unknown) {
      notify(messageFromError(err, "Could not send reply."), "warning");
    } finally {
      setSendingReply(false);
    }
  };

  return (
    <div className="shopx-support">
      <div className="shopx-card">
        <div className="shopx-card__head" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <h2>Partner Support &amp; Help Desk</h2>
            <p>Direct priority channel to HealthyHub Admin, Operations, and Finance teams.</p>
          </div>
          <button type="button" className="so-btn so-btn--primary" onClick={() => setCreateModalOpen(true)}>
            <Icon name="plus" size={15} /> Raise Support Ticket
          </button>
        </div>

        {loading ? (
          <p className="shopx-tablefoot">Loading tickets…</p>
        ) : tickets.length === 0 ? (
          <div className="shopx-empty">
            <span><Icon name="bell" size={24} /></span>
            <div>
              <strong>No support tickets raised</strong>
              <p>Have an inquiry about settlements, inventory, or order dispatch? Raise a ticket anytime.</p>
            </div>
          </div>
        ) : (
          <div className="shopx-table-wrap">
            <table className="shopx-table">
              <thead>
                <tr>
                  <th>Ticket #</th>
                  <th>Subject</th>
                  <th>Category</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th>Created</th>
                  <th>Conversation</th>
                </tr>
              </thead>
              <tbody>
                {tickets.map((t) => (
                  <tr key={t.id}>
                    <td><strong>#{t.ticketNumber}</strong></td>
                    <td>{t.subject}</td>
                    <td>
                      <span className="shopx-pill shopx-pill--grey" style={{ textTransform: "capitalize" }}>
                        {t.category}
                      </span>
                    </td>
                    <td>
                      <span
                        className={`shopx-pill ${
                          t.priority === "urgent" || t.priority === "high"
                            ? "shopx-pill--red"
                            : t.priority === "medium"
                            ? "shopx-pill--amber"
                            : "shopx-pill--blue"
                        }`}
                        style={{ textTransform: "capitalize" }}
                      >
                        {t.priority}
                      </span>
                    </td>
                    <td>
                      <span
                        className={`shopx-pill ${
                          t.status === "open"
                            ? "shopx-pill--blue"
                            : t.status === "in_progress"
                            ? "shopx-pill--amber"
                            : "shopx-pill--green"
                        }`}
                        style={{ textTransform: "capitalize" }}
                      >
                        {t.status.replace("_", " ")}
                      </span>
                    </td>
                    <td>{new Date(t.createdAt).toLocaleDateString("en-IN")}</td>
                    <td>
                      <button
                        type="button"
                        className="shopx-minibtn"
                        onClick={() => void loadTicketMessages(t)}
                      >
                        View Thread
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Ticket Thread Modal */}
      {selectedTicket && (
        <div className="so-modal-backdrop" onClick={() => setSelectedTicket(null)}>
          <div className="so-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 560 }}>
            <div className="so-modal__head">
              <div>
                <h3>#{selectedTicket.ticketNumber} · {selectedTicket.subject}</h3>
                <small style={{ color: "#78716c", textTransform: "capitalize" }}>
                  Category: {selectedTicket.category} · Priority: {selectedTicket.priority} · Status: {selectedTicket.status}
                </small>
              </div>
              <button type="button" className="shopx-icon-btn" onClick={() => setSelectedTicket(null)}>
                ✕
              </button>
            </div>

            <div
              className="so-modal__body"
              style={{ maxHeight: 350, overflowY: "auto", display: "flex", flexDirection: "column", gap: "0.75rem", padding: "1rem" }}
            >
              {messagesLoading ? (
                <p>Loading conversation…</p>
              ) : messages.length === 0 ? (
                <p>No messages recorded yet.</p>
              ) : (
                messages.map((m) => (
                  <div
                    key={m.id}
                    style={{
                      alignSelf: m.senderRole === "shop_owner" ? "flex-end" : "flex-start",
                      maxWidth: "85%",
                      padding: "0.75rem 1rem",
                      borderRadius: "10px",
                      background: m.senderRole === "shop_owner" ? "#dcfce7" : "#f3f4f6",
                      border: `1px solid ${m.senderRole === "shop_owner" ? "#bbf7d0" : "#e5e7eb"}`,
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", gap: "1rem", marginBottom: "0.25rem" }}>
                      <strong style={{ fontSize: "0.8rem", color: m.senderRole === "shop_owner" ? "#166534" : "#1f2937" }}>
                        {m.senderRole === "shop_owner" ? "You (Kitchen)" : "HealthyHub Support"}
                      </strong>
                      <small style={{ fontSize: "0.72rem", color: "#6b7280" }}>
                        {new Date(m.createdAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
                      </small>
                    </div>
                    <p style={{ margin: 0, fontSize: "0.88rem", whiteSpace: "pre-wrap" }}>{m.message}</p>
                  </div>
                ))
              )}
            </div>

            <form onSubmit={handleSendReply} style={{ padding: "0.75rem 1rem", borderTop: "1px solid #e7e5e4", display: "flex", gap: "8px" }}>
              <input
                type="text"
                placeholder="Type your reply to support…"
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                style={{ flex: 1, padding: "0.6rem 0.8rem", borderRadius: "6px", border: "1px solid #d6d3d1" }}
              />
              <button type="submit" className="so-btn so-btn--primary" disabled={sendingReply || !replyText.trim()}>
                {sendingReply ? "Sending…" : "Reply"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Create Ticket Modal */}
      {createModalOpen && (
        <div className="so-modal-backdrop" onClick={() => setCreateModalOpen(false)}>
          <div className="so-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 480 }}>
            <div className="so-modal__head">
              <h3>Raise Partner Support Ticket</h3>
              <button type="button" className="shopx-icon-btn" onClick={() => setCreateModalOpen(false)}>
                ✕
              </button>
            </div>
            <form onSubmit={handleCreateTicket} className="so-modal__body">
              <label className="so-field">
                <span>Subject *</span>
                <input
                  type="text"
                  required
                  placeholder="e.g. Question regarding weekly settlement UTR"
                  value={form.subject}
                  onChange={(e) => setForm({ ...form, subject: e.target.value })}
                />
              </label>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
                <label className="so-field">
                  <span>Category</span>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm({ ...form, category: e.target.value as ShopSupportTicket["category"] })
                    }
                  >
                    <option value="payment">Payment &amp; Settlements</option>
                    <option value="technical">Technical / App Issue</option>
                    <option value="business">Business / Commission</option>
                    <option value="quality">Food Quality &amp; Hygiene</option>
                    <option value="general">General Inquiry</option>
                  </select>
                </label>

                <label className="so-field">
                  <span>Priority</span>
                  <select
                    value={form.priority}
                    onChange={(e) =>
                      setForm({ ...form, priority: e.target.value as ShopSupportTicket["priority"] })
                    }
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </label>
              </div>

              <label className="so-field">
                <span>Description *</span>
                <textarea
                  rows={4}
                  required
                  placeholder="Describe your issue with order numbers, dates, or details…"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </label>

              <div className="so-modal__actions" style={{ display: "flex", justifyContent: "flex-end", gap: "8px", marginTop: "1rem" }}>
                <button type="button" className="so-btn so-btn--ghost" onClick={() => setCreateModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="so-btn so-btn--primary">
                  Submit Ticket
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
