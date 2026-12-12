import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import App from "./App.jsx";

describe("Eventora application shell", () => {
  it("shows the Eventora brand and infrastructure placeholder", () => {
    render(<App />);

    expect(screen.getByRole("link", { name: "Eventora home" })).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Events for the moments that matter." }),
    ).toBeInTheDocument();
    expect(screen.getByText("Application setup is ready")).toBeInTheDocument();
  });
});
