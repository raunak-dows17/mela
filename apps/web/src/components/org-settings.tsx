"use client";

import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { Button, Dialog, Field, Input, Textarea } from "@/components/ui";
import { ImageUpload } from "@/components/image-upload";
import type { Organization } from "@/lib/types";

export function OrgSettings({
  org,
  open,
  onClose,
  onSaved,
}: {
  org: Organization;
  open: boolean;
  onClose: () => void;
  onSaved: (organization: Organization) => void;
}) {
  const [name, setName] = useState(org.name);
  const [phone, setPhone] = useState(org.phone);
  const [description, setDescription] = useState(org.description ?? "");
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoRemoved, setLogoRemoved] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  // The dialog stays mounted, so pull the latest organisation in each time it
  // opens instead of keeping whatever was typed last time.
  useEffect(() => {
    if (!open) return;
    setName(org.name);
    setPhone(org.phone);
    setDescription(org.description ?? "");
    setLogoFile(null);
    setLogoRemoved(false);
    setError("");
  }, [open, org]);

  const reset = () => {
    setName(org.name);
    setPhone(org.phone);
    setDescription(org.description ?? "");
    setLogoFile(null);
    setLogoRemoved(false);
    setError("");
  };

  const close = () => {
    reset();
    onClose();
  };

  const save = async () => {
    setError("");

    if (name.trim().length < 2) {
      setError("The organisation name needs at least two characters.");
      return;
    }
    if (phone.trim() && !/^[0-9+\-\s()]{7,20}$/.test(phone.trim())) {
      setError("That phone number does not look right.");
      return;
    }

    setSaving(true);
    let uploadedUrl = "";
    try {
      let logoUrl = logoRemoved ? "" : (org.logoUrl ?? "");
      if (logoFile) {
        const upload = await api.upload(logoFile);
        uploadedUrl = upload.url;
        logoUrl = upload.url;
      }

      const response = await api.patch<{ organization: Organization }>("/auth/org", {
        name: name.trim(),
        phone: phone.trim(),
        description: description.trim(),
        logoUrl,
      });

      setLogoFile(null);
      setLogoRemoved(false);
      onSaved(response.organization);
      onClose();
    } catch (requestError) {
      if (uploadedUrl) {
        void api.del("/uploads", { url: uploadedUrl }).catch(() => undefined);
      }
      setError(
        requestError instanceof ApiError
          ? requestError.message
          : "Could not save the organisation. Try again.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={close}
      title="Organisation settings"
      footer={
        <>
          <Button variant="ghost" onClick={close} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={save} loading={saving}>
            Save changes
          </Button>
        </>
      }
    >
      <Field label="Organisation name" htmlFor="org-name">
        <Input id="org-name" value={name} onChange={(event) => setName(event.target.value)} />
      </Field>

      <Field
        label="Phone"
        htmlFor="org-phone"
        hint="Shown to attendees on the public page if you add contact details to an event."
      >
        <Input id="org-phone" value={phone} onChange={(event) => setPhone(event.target.value)} />
      </Field>

      <Field
        label="About"
        htmlFor="org-description"
        hint="A sentence or two about who you are. Appears in the footer of your event pages."
      >
        <Textarea
          id="org-description"
          rows={3}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
        />
      </Field>

      <ImageUpload
        label="Logo"
        value={logoRemoved ? "" : (org.logoUrl ?? "")}
        file={logoFile}
        onSelect={(file) => {
          setLogoFile(file);
          setLogoRemoved(false);
        }}
        onRemove={() => {
          setLogoFile(null);
          setLogoRemoved(true);
        }}
        hint="Square images work best. It replaces the old logo when you save."
      />

      {error ? (
        <p className="rounded-md bg-accent-soft px-3 py-2 text-sm text-danger">{error}</p>
      ) : null}
    </Dialog>
  );
}
