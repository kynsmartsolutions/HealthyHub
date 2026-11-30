import { useEffect, useState, useCallback } from "react";
import { shopSupabase as supabase } from "../../../lib/supabase";
import { messageFromError } from "../../../lib/portalAuth";
import { useToast } from "../../../context/ToastContext";
import type { PortalShop } from "../../../types/portal";
import type { ShopStaff, ShopStaffRole, StaffActivityLog } from "../../../types/database";
import { Icon } from "./ui";

interface Props {
  shop: PortalShop;
}

export function StaffView({ shop }: Props) {
  const { notify } = useToast();
  const [staffList, setStaffList] = useState<ShopStaff[]>([]);
  const [logs, setLogs] = useState<StaffActivityLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState<ShopStaff | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState<{
    fullName: string;
    email: string;
    phone: string;
    role: ShopStaffRole;
  }>({
    fullName: "",
    email: "",
    phone: "",
    role: "Kitchen Staff",
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [staffRes, logsRes] = await Promise.all([
        supabase
          .from("shop_staff")
          .select("*")
          .eq("shop_id", shop.id)
          .order("created_at", { ascending: true }),
        supabase
          .from("staff_activity_logs")
          .select("*")
          .eq("shop_id", shop.id)
          .order("created_at", { ascending: false })
          .limit(20),
      ]);

      if (staffRes.error) throw staffRes.error;
      if (logsRes.error) throw logsRes.error;

      if (staffRes.data) {
        setStaffList(
          staffRes.data.map((row) => ({
            id: row.id,
            shopId: row.shop_id,
            userId: row.user_id,
            fullName: row.full_name,
            email: row.email,
            phone: row.phone,
            role: row.role as ShopStaffRole,
            isActive: Boolean(row.is_active),
            createdAt: row.created_at,
            updatedAt: row.updated_at,
          }))
        );
      }

      if (logsRes.data) {
        setLogs(
          logsRes.data.map((row) => ({
            id: row.id,
            shopId: row.shop_id,
            staffId: row.staff_id,
            action: row.action,
            entityType: row.entity_type,
            entityId: row.entity_id,
            details: (row.details as Record<string, unknown>) || {},
            createdAt: row.created_at,
          }))
        );
      }
    } catch (err: unknown) {
      notify(messageFromError(err, "Failed to load staff records."), "warning");
    } finally {
      setLoading(false);
    }
  }, [shop.id, notify]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const openCreateModal = () => {
    setEditingStaff(null);
    setForm({
      fullName: "",
      email: "",
      phone: "",
      role: "Kitchen Staff",
    });
    setModalOpen(true);
  };

  const openEditModal = (staff: ShopStaff) => {
    setEditingStaff(staff);
    setForm({
      fullName: staff.fullName,
      email: staff.email,
      phone: staff.phone || "",
      role: staff.role,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.fullName.trim() || !form.email.trim()) {
      notify("Name and email are required.", "info");
      return;
    }

    setSaving(true);
    try {
      if (editingStaff) {
        const { error } = await supabase
          .from("shop_staff")
          .update({
            full_name: form.fullName.trim(),
            email: form.email.trim().toLowerCase(),
            phone: form.phone.trim() || null,
            role: form.role,
            updated_at: new Date().toISOString(),
          })
          .eq("id", editingStaff.id);

        if (error) throw error;
        notify("Staff member updated.", "success");
      } else {
        const { error } = await supabase.from("shop_staff").insert({
          shop_id: shop.id,
          full_name: form.fullName.trim(),
          email: form.email.trim().toLowerCase(),
          phone: form.phone.trim() || null,
          role: form.role,
          is_active: true,
        });

        if (error) throw error;
        notify("New staff member added.", "success");
      }

      setModalOpen(false);
      void loadData();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Could not save staff.";
      notify(msg, "warning");
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (staff: ShopStaff) => {
    try {
      const nextStatus = !staff.isActive;
      const { error } = await supabase
        .from("shop_staff")
        .update({ is_active: nextStatus, updated_at: new Date().toISOString() })
        .eq("id", staff.id);

      if (error) throw error;
      setStaffList((prev) =>
        prev.map((s) => (s.id === staff.id ? { ...s, isActive: nextStatus } : s))
      );
      notify(`Staff ${nextStatus ? "activated" : "deactivated"}.`, "success");
    } catch (err: unknown) {
      notify(messageFromError(err, "Failed to update status."), "warning");
    }
  };

  const handleDelete = async (staffId: string) => {
    if (!window.confirm("Are you sure you want to remove this staff member?")) return;
    try {
      const { error } = await supabase.from("shop_staff").delete().eq("id", staffId);
      if (error) throw error;
      setStaffList((prev) => prev.filter((s) => s.id !== staffId));
      notify("Staff member removed.", "success");
    } catch (err: unknown) {
      notify(messageFromError(err, "Failed to delete staff member."), "warning");
    }
  };

  return (
    <div className="shopx-staff">
      <div className="shopx-card">
        <div className="shopx-card__head" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <h2>Staff Management &amp; Role-Based Access</h2>
            <p>Manage kitchen staff, order managers, and store managers with strictly scoped permissions.</p>
          </div>
          <button type="button" className="so-btn so-btn--primary" onClick={openCreateModal}>
            <Icon name="plus" size={15} /> Add Staff
          </button>
        </div>

        <div className="shopx-info-box" style={{ margin: "1rem 0", background: "#f0fdf4", border: "1px solid #bbf7d0", padding: "1rem", borderRadius: "8px", fontSize: "0.85rem", color: "#166534" }}>
          <strong>Role Permissions Matrix:</strong>
          <ul style={{ margin: "0.4rem 0 0 1.2rem", lineHeight: 1.5 }}>
            <li><strong>Manager:</strong> Full operational access (Catalog, Inventory, Staff, Analytics). Blocked from editing settled payouts.</li>
            <li><strong>Order Manager:</strong> Can accept, prepare, and complete customer orders and manage customer CRM. Strictly blocked from Bank/UPI Payout accounts.</li>
            <li><strong>Kitchen Staff:</strong> Restricted to Live Orders (Preparing/Ready), Inventory counts, and Food Safety checklists. Blocked from financial records.</li>
          </ul>
        </div>

        {loading ? (
          <p className="shopx-tablefoot">Loading staff directory…</p>
        ) : staffList.length === 0 ? (
          <div className="shopx-empty">
            <span><Icon name="users" size={24} /></span>
            <div>
              <strong>No staff members yet</strong>
              <p>Add team members to delegate order prep, kitchen management, and customer support.</p>
            </div>
          </div>
        ) : (
          <div className="shopx-table-wrap">
            <table className="shopx-table">
              <thead>
                <tr>
                  <th>Staff Member</th>
                  <th>Contact</th>
                  <th>Assigned Role</th>
                  <th>Status</th>
                  <th>Added On</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {staffList.map((staff) => (
                  <tr key={staff.id}>
                    <td>
                      <strong>{staff.fullName}</strong>
                      <small>{staff.email}</small>
                    </td>
                    <td>{staff.phone || "—"}</td>
                    <td>
                      <span
                        className={`shopx-pill ${
                          staff.role === "Manager"
                            ? "shopx-pill--violet"
                            : staff.role === "Order Manager"
                            ? "shopx-pill--blue"
                            : "shopx-pill--green"
                        }`}
                      >
                        {staff.role}
                      </span>
                    </td>
                    <td>
                      <span className={`shopx-pill ${staff.isActive ? "shopx-pill--green" : "shopx-pill--grey"}`}>
                        {staff.isActive ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td>{new Date(staff.createdAt).toLocaleDateString("en-IN")}</td>
                    <td>
                      <div style={{ display: "flex", gap: "6px" }}>
                        <button type="button" className="shopx-minibtn" onClick={() => openEditModal(staff)}>
                          Edit
                        </button>
                        <button type="button" className="shopx-minibtn" onClick={() => void toggleStatus(staff)}>
                          {staff.isActive ? "Deactivate" : "Activate"}
                        </button>
                        <button
                          type="button"
                          className="shopx-minibtn"
                          style={{ color: "#b91c1c" }}
                          onClick={() => void handleDelete(staff.id)}
                        >
                          Remove
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {logs.length > 0 && (
        <div className="shopx-card" style={{ marginTop: "1.5rem" }}>
          <div className="shopx-card__head">
            <div>
              <h2>Staff Audit Trail</h2>
              <p>Recent operational actions performed by team members.</p>
            </div>
          </div>
          <div className="shopx-table-wrap">
            <table className="shopx-table">
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>Action</th>
                  <th>Entity</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.id}>
                    <td>{new Date(log.createdAt).toLocaleString("en-IN")}</td>
                    <td><strong>{log.action}</strong></td>
                    <td>{log.entityType}</td>
                    <td><small>{JSON.stringify(log.details)}</small></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {modalOpen && (
        <div className="so-modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="so-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 460 }}>
            <div className="so-modal__head">
              <h3>{editingStaff ? "Edit Staff Member" : "Add Staff Member"}</h3>
              <button type="button" className="shopx-icon-btn" onClick={() => setModalOpen(false)}>
                ✕
              </button>
            </div>
            <form onSubmit={handleSubmit} className="so-modal__body">
              <label className="so-field">
                <span>Full Name *</span>
                <input
                  type="text"
                  required
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  placeholder="e.g. Ramesh Kumar"
                />
              </label>

              <label className="so-field">
                <span>Email Address *</span>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="e.g. ramesh@healthyhub.in"
                />
              </label>

              <label className="so-field">
                <span>Mobile Number</span>
                <input
                  type="tel"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="10-digit number"
                />
              </label>

              <label className="so-field">
                <span>Role *</span>
                <select
                  value={form.role}
                  onChange={(e) => setForm({ ...form, role: e.target.value as ShopStaffRole })}
                >
                  <option value="Kitchen Staff">Kitchen Staff (Orders &amp; Food Safety)</option>
                  <option value="Order Manager">Order Manager (Orders, CRM, Refunds)</option>
                  <option value="Manager">Manager (Full Ops, Inventory, Reports)</option>
                </select>
              </label>

              <div className="so-modal__actions" style={{ display: "flex", justifyContent: "flex-end", gap: "8px", marginTop: "1rem" }}>
                <button type="button" className="so-btn so-btn--ghost" onClick={() => setModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="so-btn so-btn--primary" disabled={saving}>
                  {saving ? "Saving…" : editingStaff ? "Update Staff" : "Add Staff"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
