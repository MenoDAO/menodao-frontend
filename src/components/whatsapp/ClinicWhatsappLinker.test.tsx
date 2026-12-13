import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  ClinicWhatsappLinker,
  formatPairingCode,
  type ClinicWhatsappLinkerApi,
} from "./ClinicWhatsappLinker";

function renderLinker(
  api: ClinicWhatsappLinkerApi,
  props: Partial<Parameters<typeof ClinicWhatsappLinker>[0]> = {},
) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <ClinicWhatsappLinker api={api} {...props} />
    </QueryClientProvider>,
  );
}

function makeApi(
  overrides: Partial<ClinicWhatsappLinkerApi> = {},
): jest.Mocked<ClinicWhatsappLinkerApi> {
  return {
    start: jest.fn().mockResolvedValue({ id: "s-1", status: "AWAITING_SCAN" }),
    status: jest
      .fn()
      .mockResolvedValue({ status: "AWAITING_SCAN", phoneNumber: null }),
    qr: jest.fn().mockResolvedValue({ qr: "data:image/png;base64,AAAA" }),
    pairingCode: jest.fn().mockResolvedValue({ pairingCode: "abcd1234" }),
    ...overrides,
  } as jest.Mocked<ClinicWhatsappLinkerApi>;
}

describe("ClinicWhatsappLinker", () => {
  it("starts linking and shows the gateway QR code", async () => {
    const api = makeApi();
    renderLinker(api);

    await userEvent.click(
      screen.getByRole("button", { name: /start linking/i }),
    );

    expect(api.start).toHaveBeenCalledTimes(1);
    const qr = await screen.findByAltText("WhatsApp linking QR code");
    expect(qr).toHaveAttribute("src", "data:image/png;base64,AAAA");
    expect(api.qr).toHaveBeenCalledWith("s-1");
  });

  it("requests a pairing code for the clinic number and formats it", async () => {
    const api = makeApi();
    renderLinker(api, { sessionId: "s-1", defaultPhone: "0712345678" });

    await userEvent.click(
      await screen.findByRole("tab", { name: /use a pairing code/i }),
    );
    await userEvent.click(
      screen.getByRole("button", { name: /get pairing code/i }),
    );

    expect(api.pairingCode).toHaveBeenCalledWith("s-1", "0712345678");
    expect(await screen.findByTestId("pairing-code")).toHaveTextContent(
      "ABCD-1234",
    );
  });

  it("reports the connected number once the phone links", async () => {
    const onConnected = jest.fn();
    const api = makeApi({
      status: jest
        .fn()
        .mockResolvedValue({
          status: "CONNECTED",
          phoneNumber: "254712345678",
        }),
    });
    renderLinker(api, { sessionId: "s-1", onConnected });

    expect(
      await screen.findByText(/whatsapp is connected/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/\+254712345678/)).toBeInTheDocument();
    await waitFor(() =>
      expect(onConnected).toHaveBeenCalledWith("254712345678"),
    );
  });

  it("offers to link again when the phone logged out", async () => {
    const api = makeApi({
      status: jest
        .fn()
        .mockResolvedValue({ status: "DISCONNECTED", phoneNumber: null }),
    });
    renderLinker(api, { sessionId: "s-1" });

    await userEvent.click(
      await screen.findByRole("button", { name: /link again/i }),
    );
    expect(api.start).toHaveBeenCalledTimes(1);
  });

  it("shows the server's reason when linking cannot start", async () => {
    const api = makeApi({
      start: jest
        .fn()
        .mockRejectedValue(new Error("Every OpenWA gateway shard is full.")),
    });
    renderLinker(api);

    await userEvent.click(
      screen.getByRole("button", { name: /start linking/i }),
    );
    expect(
      await screen.findByText(/every openwa gateway shard is full/i),
    ).toBeInTheDocument();
  });
});

describe("formatPairingCode", () => {
  it("groups an 8 character code", () => {
    expect(formatPairingCode("abcd1234")).toBe("ABCD-1234");
    expect(formatPairingCode("ABCD-1234")).toBe("ABCD-1234");
  });
});
