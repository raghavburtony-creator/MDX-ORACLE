import { describe, expect, it, vi } from "vitest";
import { ApiError } from "../api";
import { renderReportScreen } from "./report";

function fillForm(element: HTMLElement, file = new File(["leaf"], "leaf.jpg", { type: "image/jpeg" })) {
  const form = element.querySelector("form");
  const photo = element.querySelector<HTMLInputElement>("[name=photo]");
  const description = element.querySelector<HTMLTextAreaElement>("[name=description]");
  const locality = element.querySelector<HTMLInputElement>("[name=locality]");
  if (!form || !photo || !description || !locality) throw new Error("Report form is incomplete.");
  Object.defineProperty(photo, "files", { configurable: true, value: [file] });
  description.value = "Brown spots on the lower leaves.";
  locality.value = "Moka";
  return { form, photo, description, locality };
}

describe("farmer report form (#72)", () => {
  it("sends the farmer-confirmed problem with a reattached photo and locality only", async () => {
    const submitted: import("./report").ReportFormValues[] = [];
    const submit = vi.fn(async (values: import("./report").ReportFormValues) => {
      submitted.push(values);
      return { report_id: 42, ref: "R-2026-000042", status: "NEW", message: "Awaiting verification" };
    });
    const onView = vi.fn();
    const element = renderReportScreen("Early blight", submit, vi.fn(), onView);
    expect(element.textContent).toContain("Choose the photo again");
    expect(element.textContent).toContain("Do not enter GPS coordinates");
    const { form } = fillForm(element);

    form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    await vi.waitFor(() => expect(element.querySelector("[data-report-sent]")).not.toBeNull());

    expect(submit).toHaveBeenCalledOnce();
    const values = submitted[0]!;
    expect(values.description).toBe("Brown spots on the lower leaves.");
    expect(values.photo.name).toBe("leaf.jpg");
    expect(values.locality).toBe("Moka");
    expect(values.idempotency_key).toMatch(/^[0-9a-f-]{32,36}$/);
    expect(element.textContent).toContain("Sent for review");
    expect(element.textContent).toContain("R-2026-000042");
    element.querySelector<HTMLButtonElement>("[data-report-sent] + button")?.click();
    expect(onView).toHaveBeenCalledOnce();
  });

  it("rejects unsupported files before calling the API", () => {
    const submit = vi.fn();
    const element = renderReportScreen("Early blight", submit, vi.fn(), vi.fn());
    const { form } = fillForm(element, new File(["not a photo"], "notes.txt", { type: "text/plain" }));
    form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    expect(submit).not.toHaveBeenCalled();
    expect(element.textContent).toContain("Choose a readable JPEG, PNG or WebP photo under 8 MB.");
  });

  it("keeps the farmer's text after a server error and reuses the same submission key", async () => {
    const submitted: import("./report").ReportFormValues[] = [];
    const submit = vi.fn(async (values: import("./report").ReportFormValues) => { submitted.push(values); throw new Error("connection detail"); });
    const element = renderReportScreen("Early blight", submit, vi.fn(), vi.fn());
    const { form, description } = fillForm(element);
    form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    await vi.waitFor(() => expect(element.textContent).toContain("Your report was not sent."));
    expect(description.value).toBe("Brown spots on the lower leaves.");
    const firstKey = submitted[0]?.idempotency_key ?? "";
    form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    await vi.waitFor(() => expect(submit).toHaveBeenCalledTimes(2));
    const secondKey = submitted[1]?.idempotency_key ?? "";
    expect(secondKey).toBe(firstKey);
  });

  it("offline: keeps the words on this phone and never says the report was sent", async () => {
    const online = vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    const submit = vi.fn();
    const local = { save: vi.fn(async () => undefined), clear: vi.fn(async () => undefined) };
    const element = renderReportScreen("Early blight", submit, vi.fn(), vi.fn(), local);
    const { form } = fillForm(element);
    form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    await vi.waitFor(() => expect(element.querySelector<HTMLElement>("[data-saved-local]")?.hidden).toBe(false));
    expect(submit).not.toHaveBeenCalled();
    expect(local.save).toHaveBeenCalledWith("Brown spots on the lower leaves.", "Moka", "Draft");
    expect(element.textContent).toContain("You are offline. Your report was not sent.");
    expect(element.querySelector("[data-report-sent]")).toBeNull();
    online.mockRestore();
  });

  it("clears the local copy once the server confirms the report", async () => {
    const local = { save: vi.fn(async () => undefined), clear: vi.fn(async () => undefined) };
    const submit = vi.fn(async () => ({ report_id: 1, ref: "R-1", status: "NEW", message: "" }));
    const element = renderReportScreen("Early blight", submit as never, vi.fn(), vi.fn(), local);
    const { form } = fillForm(element);
    form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    await vi.waitFor(() => expect(element.querySelector("[data-report-sent]")).not.toBeNull());
    expect(local.clear).toHaveBeenCalledOnce();
  });

  it("restores saved text and sends with the original draft ID", async () => {
    const draftId = "f47ac10b-58cc-4372-a567-0e02b2c3d479";
    const local = {
      submissionId: draftId,
      save: vi.fn(async () => undefined),
      setState: vi.fn(async () => undefined),
      clear: vi.fn(async () => undefined),
    };
    const submitted: import("./report").ReportFormValues[] = [];
    const submit = vi.fn(async (values: import("./report").ReportFormValues) => {
      submitted.push(values);
      return { report_id: 8, ref: "R-2026-000008", status: "NEW", message: "" };
    });
    const element = renderReportScreen("Early blight", submit, vi.fn(), vi.fn(), local, {
      description: "Brown marks under the leaves",
      locality_choice: "Moka",
      state: "Needs attention",
    });
    const description = element.querySelector<HTMLTextAreaElement>("[name=description]");
    const locality = element.querySelector<HTMLInputElement>("[name=locality]");
    const photo = element.querySelector<HTMLInputElement>("[name=photo]");
    const form = element.querySelector("form");
    if (!description || !locality || !photo || !form) throw new Error("Report form is incomplete.");
    expect(description.value).toBe("Brown marks under the leaves");
    expect(locality.value).toBe("Moka");
    Object.defineProperty(photo, "files", {
      configurable: true,
      value: [new File(["leaf"], "leaf.jpg", { type: "image/jpeg" })],
    });
    form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    await vi.waitFor(() => expect(element.querySelector("[data-report-sent]")).not.toBeNull());
    expect(submitted[0]?.idempotency_key).toBe(draftId);
  });

  it("retries a lost response with the same key and keeps the draft until confirmation", async () => {
    const draftId = "f47ac10b-58cc-4372-a567-0e02b2c3d479";
    const local = {
      submissionId: draftId,
      save: vi.fn(async () => undefined),
      setState: vi.fn(async () => undefined),
      clear: vi.fn(async () => undefined),
    };
    const keys: string[] = [];
    const submit = vi.fn(async (values: import("./report").ReportFormValues) => {
      keys.push(values.idempotency_key);
      if (keys.length === 1) throw new Error("Response lost after request");
      return { report_id: 8, ref: "R-2026-000008", status: "NEW", message: "" };
    });
    const element = renderReportScreen("Early blight", submit, vi.fn(), vi.fn(), local);
    const { form } = fillForm(element);
    form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    await vi.waitFor(() => expect(element.textContent).toContain("Your report was not sent."));
    expect(local.clear).not.toHaveBeenCalled();
    form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    await vi.waitFor(() => expect(element.querySelector("[data-report-sent]")).not.toBeNull());
    expect(keys).toEqual([draftId, draftId]);
    expect(local.clear).toHaveBeenCalledOnce();
  });

  it("shows a server 422 message and keeps the draft for correction", async () => {
    const local = {
      submissionId: "f47ac10b-58cc-4372-a567-0e02b2c3d479",
      save: vi.fn(async () => undefined),
      setState: vi.fn(async () => undefined),
      clear: vi.fn(async () => undefined),
    };
    const submit = vi.fn(async () => { throw new ApiError("Choose a known problem for the selected crop.", 422); });
    const element = renderReportScreen("Early blight", submit as never, vi.fn(), vi.fn(), local);
    const { form } = fillForm(element);
    form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    await vi.waitFor(() => expect(element.textContent).toContain("Choose a known problem for the selected crop."));
    expect(local.save).toHaveBeenCalledWith("Brown spots on the lower leaves.", "Moka", "Needs attention");
    expect(local.clear).not.toHaveBeenCalled();
  });

  it("autosaves edits locally and never sends automatically on reconnect", async () => {
    const online = vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    const local = {
      submissionId: "f47ac10b-58cc-4372-a567-0e02b2c3d479",
      save: vi.fn(async () => undefined),
      setState: vi.fn(async () => undefined),
      clear: vi.fn(async () => undefined),
    };
    const submit = vi.fn(async () => ({ report_id: 1, ref: "R-2026-000001", status: "NEW", message: "" }));
    const element = renderReportScreen("Early blight", submit as never, vi.fn(), vi.fn(), local);
    document.body.append(element);
    const { description, locality } = fillForm(element);
    description.dispatchEvent(new Event("input", { bubbles: true }));
    locality.dispatchEvent(new Event("input", { bubbles: true }));
    await vi.waitFor(() => expect(local.save).toHaveBeenCalled());
    expect(local.save).toHaveBeenLastCalledWith("Brown spots on the lower leaves.", "Moka", "Draft");
    window.dispatchEvent(new Event("online"));
    await vi.waitFor(() => expect(local.save).toHaveBeenLastCalledWith("Brown spots on the lower leaves.", "Moka", "Ready"));
    expect(submit).not.toHaveBeenCalled();
    element.remove();
    online.mockRestore();
  });
});
