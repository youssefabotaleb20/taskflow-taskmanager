import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import { renderApp } from "./render";
import { alice, bob, db, seedProject } from "./server";

async function openSettings(project = seedProject()) {
  const { user } = renderApp(`/projects/${project.id}`);
  await user.click(await screen.findByRole("button", { name: "Settings" }));
  return { user, dialog: await screen.findByRole("dialog", { name: /project settings/i }) };
}

describe("project settings", () => {
  beforeEach(() => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
  });

  it("renames a project", async () => {
    const { user, dialog } = await openSettings();
    const name = within(dialog).getByLabelText("Name");
    await user.clear(name);
    await user.click(within(dialog).getByRole("button", { name: /save changes/i }));
    expect(within(dialog).getByText("Give the project a name")).toBeInTheDocument();

    await user.type(name, "Spring relaunch");
    await user.click(within(dialog).getByRole("button", { name: /save changes/i }));
    expect(await screen.findByRole("heading", { level: 1, name: "Spring relaunch" })).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("removes a member", async () => {
    const { user, dialog } = await openSettings();
    await user.click(within(dialog).getByRole("button", { name: "Remove Bob Jones" }));
    await waitFor(() => expect(within(dialog).queryByText("Bob Jones")).not.toBeInTheDocument());
    expect(db.projects[0].members).toEqual([alice]);
  });

  it("deletes a project and returns to the list", async () => {
    const { user, dialog } = await openSettings();
    await user.click(within(dialog).getByRole("button", { name: /delete project/i }));
    expect(await screen.findByText("No projects yet")).toBeInTheDocument();
    expect(db.projects).toHaveLength(0);
  });

  it("does nothing when the confirmation is cancelled", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(false);
    const { user, dialog } = await openSettings();
    await user.click(within(dialog).getByRole("button", { name: /delete project/i }));
    expect(db.projects).toHaveLength(1);
  });

  it("lets a member leave, and offers nothing else", async () => {
    const { user, dialog } = await openSettings(seedProject({ owner: bob, members: [bob, alice] }));
    expect(within(dialog).queryByRole("button", { name: /delete project|save changes|remove/i })).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: /leave project/i }));
    expect(await screen.findByText("No projects yet")).toBeInTheDocument();
    expect(db.projects[0].members).toEqual([bob]);
  });
});
