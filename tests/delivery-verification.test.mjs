import { describe, it } from "node:test";
import assert from "node:assert/strict";

const STATUSES = ["Incomplete Profile", "Pending Admin Approval", "Approved", "Rejected"];
const REQUIRED_FIELDS = [
  "fullName",
  "phone",
  "email",
  "address",
  "city",
  "pincode",
  "vehicleType",
  "vehicleNumber",
  "drivingLicenseNumber",
  "licenseExpiryDate",
  "rcNumber",
  "drivingLicenseUrl",
  "rcDocUrl",
  "aadhaarDocUrl",
  "selfieUrl",
];

function registerDeliveryPartner(input) {
  return {
    fullName: input.fullName,
    email: input.email,
    password: input.password,
    phone: "",
    status: "Incomplete Profile",
    rejectionReason: null,
  };
}

function isComplete(profile) {
  return REQUIRED_FIELDS.every((key) => String(profile[key] ?? "").trim().length > 0);
}

function submitProfile(profile) {
  if (!isComplete(profile)) {
    throw new Error("Complete every mandatory field and upload all required documents before submitting");
  }
  return { ...profile, status: "Pending Admin Approval", rejectionReason: null };
}

function reviewProfile(profile, decision, admin, reason) {
  if (!admin.isPlatformAdmin) throw new Error("Unauthorized: Only platform administrators can review delivery profiles");
  if (profile.status !== "Pending Admin Approval") throw new Error("Only pending delivery profiles can be reviewed");
  if (decision === "approve" && !isComplete(profile)) throw new Error("Cannot approve an incomplete delivery profile");
  if (decision === "reject" && !String(reason ?? "").trim()) throw new Error("A rejection reason is required");
  return {
    ...profile,
    status: decision === "approve" ? "Approved" : "Rejected",
    rejectionReason: decision === "reject" ? reason.trim() : null,
  };
}

function canReceiveAssignments(profile) {
  return profile.status === "Approved";
}

function completeRegistrationProfile() {
  const profile = registerDeliveryPartner({ fullName: "Ravi", email: "ravi@example.com", password: "secret123" });
  return Object.assign(profile, Object.fromEntries(REQUIRED_FIELDS.map((key) => [key, `${key}-value`])));
}

describe("HealthyHub Delivery Partner Verification", () => {
  it("uses only the four required status labels", () => {
    assert.deepEqual(STATUSES, ["Incomplete Profile", "Pending Admin Approval", "Approved", "Rejected"]);
  });

  it("registers with only name, email, and password and starts as Incomplete Profile", () => {
    const profile = registerDeliveryPartner({
      fullName: "Ravi",
      email: "ravi@example.com",
      password: "secret123",
      vehicleType: "bike",
      verificationStatus: "Approved",
    });

    assert.equal(profile.fullName, "Ravi");
    assert.equal(profile.email, "ravi@example.com");
    assert.equal(profile.password, "secret123");
    assert.equal("vehicleType" in profile, false);
    assert.equal("verificationStatus" in profile, false);
    assert.equal(profile.status, "Incomplete Profile");
  });

  it("blocks submission until every mandatory detail and document is present", () => {
    const incomplete = registerDeliveryPartner({ fullName: "Ravi", email: "ravi@example.com", password: "secret123" });
    assert.throws(() => submitProfile(incomplete), /Complete every mandatory field/);

    const complete = completeRegistrationProfile();
    assert.equal(submitProfile(complete).status, "Pending Admin Approval");
  });

  it("requires an admin and a reason for rejection", () => {
    const pending = submitProfile(completeRegistrationProfile());
    assert.throws(() => reviewProfile(pending, "approve", { isPlatformAdmin: false }), /Unauthorized/);
    assert.throws(() => reviewProfile(pending, "reject", { isPlatformAdmin: true }, "  "), /rejection reason/);

    const rejected = reviewProfile(pending, "reject", { isPlatformAdmin: true }, "  Licence unclear  ");
    assert.equal(rejected.status, "Rejected");
    assert.equal(rejected.rejectionReason, "Licence unclear");
  });

  it("allows only approved riders to receive assignments", () => {
    const profile = registerDeliveryPartner({ fullName: "Ravi", email: "ravi@example.com", password: "secret123" });
    const pending = submitProfile(completeRegistrationProfile());
    const approved = reviewProfile(pending, "approve", { isPlatformAdmin: true });
    const rejected = reviewProfile(pending, "reject", { isPlatformAdmin: true }, "Documents invalid");

    assert.equal(canReceiveAssignments(profile), false);
    assert.equal(canReceiveAssignments(pending), false);
    assert.equal(canReceiveAssignments(rejected), false);
    assert.equal(canReceiveAssignments(approved), true);
  });

  it("lets rejected riders correct details and resubmit", () => {
    const pending = submitProfile(completeRegistrationProfile());
    const rejected = reviewProfile(pending, "reject", { isPlatformAdmin: true }, "Selfie does not match");
    const corrected = submitProfile({ ...rejected, selfieUrl: "new-selfie" });

    assert.equal(corrected.status, "Pending Admin Approval");
    assert.equal(corrected.rejectionReason, null);
  });
});
