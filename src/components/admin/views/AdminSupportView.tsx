import { useMemo, useState } from "react";
import { Icon } from "../../../pages/portal/shop/ui";
import type { AdminDataState } from "../../../hooks/useAdminData";
import type { ShopSupportTicket } from "../../../types/portal";

export function AdminSupportView({ data }: { data: AdminDataState }) {
  const { tickets, ticketMessages, shops, replyTicket, updateTicketStatus } = data;

  const [search, setSearch] = useState("");
  const [priorityFilter, setPriorityFilter] = useState<string>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const [selectedTicket, setSelectedTicket] = useState<ShopSupportTicket | null>(null);
  const [replyMessage, setReplyMessage] = useState("");
  const [sending, setSending] = useState(false);

  const shopMap = useMemo(() => new Map(shops.map((s) => [s.id, s.name])), [shops]);

  const filteredTickets = useMemo(() => {
    return tickets.filter((t) => {
      if (priorityFilter !== "all" && t.priority !== priorityFilter) return false;
      if (categoryFilter !== "all" && t.category !== categoryFilter) return false;
      if (statusFilter !== "all" && t.status !== statusFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const shopName = shopMap.get(t.shopId)?.toLowerCase() || "";
        return (
          t.ticketNumber.toLowerCase().includes(q) ||
          t.subject.toLowerCase().includes(q) ||
          shopName.includes(q)
        );
      }
      return true;
    });
  }, [tickets, priorityFilter, categoryFilter, statusFilter, search, shopMap]);

  const activeMessages = useMemo(() => {
    if (!selectedTicket) return [];
    return ticketMessages.filter((m) => m.ticketId === selectedTicket.id);
  }, [ticketMessages, selectedTicket]);

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket || !replyMessage.trim()) return;

    setSending(true);
    const ok = await replyTicket(selectedTicket.id, replyMessage.trim());
    setSending(false);

    if (ok) {
      setReplyMessage("");
    } else {
      alert("Failed to deliver reply message.");
    }
  };

  const handleStatusChange = async (nextStatus: "open" | "in_progress" | "resolved" | "closed") => {
    if (!selectedTicket) return;
    const ok = await updateTicketStatus(selectedTicket.id, nextStatus);
    if (ok) {
      setSelectedTicket((prev) => (prev ? { ...prev, status: nextStatus } : null));
    } else {
      alert("Failed to update ticket status.");
    }
  };

  return (
    <div className="admin-view">
      <div className="admin-pagehead">
        <div>
          <h1>Kitchen Support Help Desk</h1>
          <p>Respond to partner inquiries, payout questions, technical issues, and disputes.</p>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "360px 1fr", gap: "20px", alignItems: "flex-start" }}>
        {/* Ticket List Pane */}
        <div>
          <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginBottom: "12px" }}>
            <div className="shopx-search">
              <Icon name="search" size={15} />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search ticket #, subject..."
                aria-label="Search tickets"
              />
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "6px" }}>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                style={{ padding: "6px 6px", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "11px" }}
              >
                <option value="all">Categories</option>
                <option value="payment">Payment</option>
                <option value="technical">Technical</option>
                <option value="business">Business</option>
                <option value="quality">Quality</option>
              </select>

              <select
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value)}
                style={{ padding: "6px 6px", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "11px" }}
              >
                <option value="all">Priorities</option>
                <option value="urgent">Urgent</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                style={{ padding: "6px 6px", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "11px" }}
              >
                <option value="all">Statuses</option>
                <option value="open">Open</option>
                <option value="in_progress">In Progress</option>
                <option value="resolved">Resolved</option>
                <option value="closed">Closed</option>
              </select>
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "8px", maxHeight: "640px", overflowY: "auto" }}>
            {filteredTickets.length === 0 ? (
              <div style={{ padding: "24px 16px", textAlign: "center", color: "#64748b", background: "#ffffff", borderRadius: "8px" }}>
                No tickets matching criteria.
              </div>
            ) : (
              filteredTickets.map((t) => {
                const isSelected = selectedTicket?.id === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedTicket(t)}
                    style={{
                      display: "block",
                      width: "100%",
                      textAlign: "left",
                      padding: "12px 14px",
                      borderRadius: "8px",
                      background: isSelected ? "#ecfdf5" : "#ffffff",
                      border: isSelected ? "2px solid #059669" : "1px solid #e2e8f0",
                      cursor: "pointer",
                      transition: "all 0.12s",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "3px" }}>
                      <strong style={{ fontSize: "13px", color: isSelected ? "#065f46" : "#0f172a" }}>
                        {t.ticketNumber}
                      </strong>
                      <span
                        className={`hh-badge ${
                          t.priority === "urgent"
                            ? "hh-badge--danger"
                            : t.priority === "high"
                              ? "hh-badge--warning"
                              : "hh-badge--neutral"
                        }`}
                        style={{ fontSize: "10px", padding: "1px 6px" }}
                      >
                        {t.priority.toUpperCase()}
                      </span>
                    </div>
                    <div style={{ fontSize: "13px", fontWeight: 600, color: "#334155", marginBottom: "2px" }}>
                      {t.subject}
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", color: "#64748b" }}>
                      <span>{shopMap.get(t.shopId) || "Kitchen"}</span>
                      <span>{t.status.toUpperCase()}</span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Ticket Chat & Management Pane */}
        {selectedTicket ? (
          <div className="shopx-card" style={{ display: "flex", flexDirection: "column", minHeight: "560px", padding: 0 }}>
            {/* Thread Header */}
            <div
              style={{
                padding: "16px 20px",
                borderBottom: "1px solid #e2e8f0",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                background: "#f8fafc",
              }}
            >
              <div>
                <h3 style={{ margin: "0 0 2px", fontSize: "16px" }}>{selectedTicket.subject}</h3>
                <small style={{ color: "#64748b" }}>
                  Ticket {selectedTicket.ticketNumber} · Kitchen: <strong>{shopMap.get(selectedTicket.shopId) || "Partner"}</strong> · Category: {selectedTicket.category}
                </small>
              </div>

              <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                <select
                  value={selectedTicket.status}
                  onChange={(e) => void handleStatusChange(e.target.value as never)}
                  style={{ padding: "6px 10px", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "12px", fontWeight: 600 }}
                >
                  <option value="open">Open</option>
                  <option value="in_progress">In Progress</option>
                  <option value="resolved">Resolved</option>
                  <option value="closed">Closed</option>
                </select>
              </div>
            </div>

            {/* Thread Messages */}
            <div style={{ flex: 1, padding: "20px", overflowY: "auto", display: "flex", flexDirection: "column", gap: "12px", maxHeight: "400px" }}>
              {activeMessages.length === 0 ? (
                <div style={{ textAlign: "center", color: "#64748b", margin: "auto" }}>
                  <p>No messages in this ticket yet. Reply below to initiate response.</p>
                </div>
              ) : (
                activeMessages.map((m) => {
                  const isAdmin = m.senderRole === "admin";
                  return (
                    <div
                      key={m.id}
                      style={{
                        alignSelf: isAdmin ? "flex-end" : "flex-start",
                        maxWidth: "75%",
                        padding: "10px 14px",
                        borderRadius: isAdmin ? "12px 12px 2px 12px" : "12px 12px 12px 2px",
                        background: isAdmin ? "#065f46" : "#f1f5f9",
                        color: isAdmin ? "#ffffff" : "#0f172a",
                        fontSize: "13px",
                      }}
                    >
                      <div style={{ fontSize: "10.5px", opacity: 0.8, marginBottom: "2px" }}>
                        {m.senderName || (isAdmin ? "HealthyHub Admin" : "Kitchen Partner")} · {new Date(m.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      </div>
                      <p style={{ margin: 0, lineHeight: 1.4 }}>{m.message}</p>
                    </div>
                  );
                })
              )}
            </div>

            {/* Composer */}
            <form onSubmit={handleSendReply} style={{ padding: "16px", borderTop: "1px solid #e2e8f0", background: "#f8fafc", display: "flex", gap: "10px" }}>
              <input
                type="text"
                value={replyMessage}
                onChange={(e) => setReplyMessage(e.target.value)}
                placeholder="Type your response to the kitchen partner..."
                style={{ flex: 1, padding: "10px 14px", borderRadius: "8px", border: "1px solid #cbd5e1", fontSize: "13px" }}
              />
              <button
                type="submit"
                className="hh-btn hh-btn--primary"
                disabled={sending || !replyMessage.trim()}
              >
                {sending ? "Sending…" : "Send Reply"}
              </button>
            </form>
          </div>
        ) : (
          <div
            className="shopx-card flex flex-col items-center justify-center text-center"
            style={{
              padding: "80px 24px",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              textAlign: "center",
              color: "#64748b",
              minHeight: "480px",
            }}
          >
            <div
              style={{
                width: "48px",
                height: "48px",
                borderRadius: "14px",
                background: "#f1f5f9",
                color: "#64748b",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                margin: "0 auto 12px",
              }}
            >
              <Icon name="bell" size={26} />
            </div>
            <h3 style={{ margin: "0 0 6px", fontSize: "16px", color: "#0f172a" }}>
              Select a support ticket
            </h3>
            <p style={{ margin: 0, fontSize: "13px", maxWidth: "340px" }}>
              Choose any ticket on the left to read conversation history and send direct replies.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
