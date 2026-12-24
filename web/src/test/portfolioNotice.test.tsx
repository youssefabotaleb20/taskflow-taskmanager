import { describe, expect, it } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PortfolioNotice } from "../components/PortfolioNotice";

describe("portfolio notice", () => {
  it("shows once per session and links to the portfolio", async () => {
    const user = userEvent.setup();
    const { unmount } = render(<PortfolioNotice />);

    expect(await screen.findByRole("dialog", { name: /portfolio project/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /view my portfolio/i })).toHaveAttribute(
      "href",
      "https://youssefabotaleb20.github.io/Portfolio/",
    );
    await user.click(screen.getByRole("button", { name: /explore the demo/i }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    unmount();
    render(<PortfolioNotice />);
    await new Promise((resolve) => setTimeout(resolve, 700));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
