export interface ExplorerTransaction {
    hash: string;
    blockNumber: string;
    timeStamp: string;
    from: string;
    to: string;
    value: string;
    isError: string;
    txreceipt_status: string;
    input: string;
    methodId: string;
    functionName: string;
}

export interface ExplorerResponse {
    status: string;
    message: string;
    result: ExplorerTransaction[];
}

export async function fetchAgentTransactions(address: string, limit: number = 5): Promise<ExplorerTransaction[]> {
    try {
        const response = await fetch(
            `/api/explorer?address=${address}&limit=${limit}`, { cache: "no-store" }
        );

        if (!response.ok) {
            throw new Error(`Explorer API error: ${response.status}`);
        }

        const data: ExplorerResponse = await response.json();

        if (data.status === "1" && Array.isArray(data.result)) {
            return data.result;
        }

        return [];
    } catch (error) {
        console.error(`Failed to fetch transactions for ${address}:`, error);
        return [];
    }
}
