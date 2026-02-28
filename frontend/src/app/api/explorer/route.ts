import { NextResponse } from "next/server";

export async function GET(request: Request) {
    const { searchParams } = new URL(request.url);
    const address = searchParams.get("address");
    const limit = searchParams.get("limit") || "5";

    if (!address) {
        return NextResponse.json({ status: "0", message: "Error", result: [] }, { status: 400 });
    }

    try {
        // Attempt to fetch from Monad explorer
        // Using blocksocut compatible URL (testnet-api.monadexplorer.com)
        // The server-side fetch avoids Browser CORS/Extension blocking errors
        const response = await fetch(
            `https://testnet-api.monadexplorer.com/api?module=account&action=txlist&address=${address}&startblock=0&endblock=99999999&page=1&offset=${limit}&sort=desc`,
            {
                headers: {
                    "User-Agent": "Agentic-Protocol-Dashboard/1.0",
                },
                // Abort after 5 seconds to prevent hanging
                signal: AbortSignal.timeout(5000),
            }
        );

        if (!response.ok) {
            // If explorer is down or blocks us, fail gracefully with 200 OK but empty result
            // This prevents the frontend console from showing red errors
            return NextResponse.json({ status: "0", message: "Explorer unavailable", result: [] });
        }

        const data = await response.json();
        return NextResponse.json(data);
    } catch (error) {
        // Catch fetch/network errors (like Cloudflare JS challenge or SSL handshake)
        // Gracefully return empty array so UI handles it normally
        return NextResponse.json({ status: "0", message: "Fetch failed", result: [] });
    }
}
