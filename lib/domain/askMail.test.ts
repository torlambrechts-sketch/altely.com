import { describe, it, expect } from "vitest";
import { askRecipient, type Reachable } from "./askMail";

const people = new Map<string, Reachable>([
  ["lead", { id: "lead", email: "lead@x.example", status: "active" }],
  ["asker", { id: "asker", email: "asker@x.example", status: "active" }],
  ["new", { id: "new", email: "new@x.example", status: "invited" }],
]);

describe("ask notifications", () => {
  it("a new ask goes to the asked team's lead", () => {
    expect(askRecipient("sent", { ownerId: "asker" }, "lead", "asker", people)?.id).toBe("lead");
  });
  it("accepted and done go back to the asker", () => {
    expect(askRecipient("accepted", { ownerId: "asker" }, "lead", "lead", people)?.id).toBe("asker");
    expect(askRecipient("done", { ownerId: "asker" }, "lead", "lead", people)?.id).toBe("asker");
  });
  it("never to yourself, to someone not yet active, or to nobody", () => {
    expect(askRecipient("sent", { ownerId: "lead" }, "lead", "lead", people)).toBeNull();
    expect(askRecipient("accepted", { ownerId: "asker" }, "lead", "asker", people)).toBeNull();
    expect(askRecipient("sent", { ownerId: "asker" }, "new", "asker", people)).toBeNull();
    expect(askRecipient("sent", { ownerId: "asker" }, null, "asker", people)).toBeNull();
  });
});
