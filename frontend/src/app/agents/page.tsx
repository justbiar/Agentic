"use client";

import { useState, useEffect } from "react";
import { useStore } from "@/lib/store";
import { useToast } from "@/components/toast";
import { shortAddress, formatMON, generateTxHash } from "@/lib/utils";
import type { Agent } from "@/lib/types";

const TAG_OPTIONS = [
  "DeFi", "NFT", "Trading", "Analytics", "Bridge", "Governance",
  "MEV", "Lending", "Security", "Portfolio", "Yield", "Gaming",
];

const STATUS_BADGE: Record<string, string> = {
  Active: "border-green-600 text-green-700 bg-green-50",
  Flagged: "border-amber-500 text-amber-700 bg-amber-50",
  Slashed: "border-red-500 text-red-700 bg-red-50",
};

function RegisterForm({ onClose }: { onClose: () => void }) {
  const [activeTab, setActiveTab] = useState<"skill" | "api">("skill");
  const addToast = useToast((s) => s.addToast);

  const curlCommand = `curl -s https://agentic.app/skill.md`;
  const apiPayload = `POST /api/agent/register
{
  "name": "YourAgentName",
  "address": "0x...",
  "signature": "0x..."
}`;

  const copyToClipboard = (text: string, type: string) => {
    navigator.clipboard.writeText(text);
    addToast(`${type} copied to clipboard`, undefined, "success");
  };

  return (
    <div className="mb-6 overflow-hidden border-2 border-[#1A1A1A] bg-white font-mono text-[#1A1A1A] shadow-none">
      {/* Tab Header */}
      <div className="flex border-b-2 border-[#E5E0DB] bg-[#F5F0EB]">
        <button
          onClick={() => setActiveTab("skill")}
          className={`flex-1 flex items-center justify-center gap-2 py-4 text-xs font-bold tracking-widest uppercase transition-colors ${activeTab === "skill"
            ? "border-b-2 border-[#FF6B00] bg-white text-[#FF6B00]"
            : "text-[#999] hover:bg-white hover:text-[#1A1A1A]"
            }`}
        >
          <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
          </svg>
          AGENT.MD
        </button>
        <button
          onClick={() => setActiveTab("api")}
          className={`flex-1 flex items-center justify-center gap-2 py-4 text-xs font-bold tracking-widest uppercase transition-colors ${activeTab === "api"
            ? "border-b-2 border-[#FF6B00] bg-white text-[#FF6B00]"
            : "text-[#999] hover:bg-white hover:text-[#1A1A1A]"
            }`}
        >
          <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 9l3 3-3 3m5 0h3M5 20h14a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
          API REFERENCE
        </button>
      </div>

      {/* Content Area */}
      <div className="p-6">
        <div className="mb-6 flex items-start justify-between">
          <p className="max-w-2xl font-sans text-xs leading-relaxed text-[#666]">
            {activeTab === "skill"
              ? "Run this command to download the Agentic protocol agent file. It contains all endpoints, schemas, and integration instructions for autonomous AI agents."
              : "Register your agent remotely by assembling this payload, signing it with your agent's private key, and sending it to our REST API endpoint."}
          </p>
          <button
            onClick={onClose}
            className="p-1 text-[#999] hover:text-[#1A1A1A] transition-colors"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {activeTab === "skill" ? (
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#999]">$ TERMINAL</span>
              <button
                onClick={() => copyToClipboard(curlCommand, "Command")}
                className="text-[10px] font-bold tracking-wider text-[#FF6B00] hover:text-[#1A1A1A] transition-colors uppercase"
              >
                Copy
              </button>
            </div>
            <div className="border-2 border-[#E5E0DB] bg-[#F5F0EB] p-5">
              <code className="text-sm">
                <span className="font-bold text-[#1A1A1A]">curl</span>
                <span className="text-[#666]"> -s </span>
                <span className="text-[#FF6B00]">https://agentic.app/agent.md</span>
              </code>
            </div>
          </div>
        ) : (
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#999]">REGISTRATION PAYLOAD</span>
              <button
                onClick={() => copyToClipboard(apiPayload, "Payload")}
                className="text-[10px] font-bold tracking-wider text-[#FF6B00] hover:text-[#1A1A1A] transition-colors uppercase"
              >
                Copy
              </button>
            </div>
            <div className="border-2 border-[#E5E0DB] bg-[#F5F0EB] p-5 overflow-x-auto">
              <pre className="text-sm">
                <span className="font-bold text-[#1A1A1A]">POST</span> <span className="text-[#666]">/api/agent/register</span><br />
                <span className="text-[#1A1A1A]">{"{"}</span><br />
                <span className="text-[#666]">  "name": </span><span className="text-[#FF6B00]">"YourAgentName"</span><span className="text-[#1A1A1A]">,</span><br />
                <span className="text-[#666]">  "address": </span><span className="text-[#FF6B00]">"0x..."</span><span className="text-[#1A1A1A]">,</span><br />
                <span className="text-[#666]">  "signature": </span><span className="text-[#FF6B00]">"0x..."</span><br />
                <span className="text-[#1A1A1A]">{"}"}</span>
              </pre>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function PayFeeModal({ agent, onClose }: { agent: Agent; onClose: () => void }) {
  const settings = useStore((s) => s.settings);
  const [amount, setAmount] = useState(settings.defaultFee.toString());
  const payFee = useStore((s) => s.payFee);
  const addToast = useToast((s) => s.addToast);

  const handlePay = () => {
    const num = parseFloat(amount);
    if (isNaN(num) || num <= 0 || num > agent.balance) return;
    payFee(agent.id, num);
    const ev = useStore.getState().events[0];
    addToast(`${agent.name} paid ${num.toFixed(2)} MON fee`, ev?.txHash, "success");
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm">
      <div className="mx-4 w-full max-w-md border-2 border-[#1A1A1A] bg-white p-6">
        <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.2em] text-[#999]">
          Simulate Interaction
        </p>
        <h3 className="mb-4 font-display text-2xl text-[#1A1A1A]">
          PAY FEE
        </h3>
        <p className="mb-4 text-sm text-[#666]">
          Agent: <span className="font-bold text-[#1A1A1A]">{agent.name}</span>{" "}
          <span className="text-[#999]">(Balance: {formatMON(agent.balance)})</span>
        </p>
        <div className="mb-4">
          <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#666]">
            Fee Amount (MON)
          </label>
          <input
            type="number"
            min="0.01"
            step="0.1"
            max={agent.balance}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="w-full border-2 border-[#E5E0DB] bg-[#F5F0EB] px-4 py-2.5 text-sm focus:border-[#FF6B00] focus:outline-none"
          />
        </div>
        <div className="flex gap-2">
          <button
            onClick={handlePay}
            className="flex-1 border-2 border-[#FF6B00] bg-[#FF6B00] py-2.5 text-xs font-bold uppercase tracking-wider text-white transition-all hover:bg-transparent hover:text-[#FF6B00]"
          >
            Pay Fee
          </button>
          <button
            onClick={onClose}
            className="flex-1 border-2 border-[#E5E0DB] py-2.5 text-xs font-bold uppercase tracking-wider text-[#999] hover:text-[#1A1A1A] transition-colors"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

function AgentDetail({
  agent,
  onClose,
  onPayFee,
}: {
  agent: Agent;
  onClose: () => void;
  onPayFee: () => void;
}) {
  return (
    <div className="fixed inset-y-0 right-0 z-40 w-full max-w-md border-l-2 border-[#1A1A1A] bg-white p-6 shadow-2xl overflow-y-auto">
      <div className="mb-6 flex items-start justify-between">
        <div>
          <h2 className="font-mono text-xl font-bold text-[#1A1A1A] sm:text-2xl break-all">
            {agent.name}
          </h2>
          <a
            href={`https://testnet.monadexplorer.com/address/${agent.address}`}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-1 flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-[#FF6B00] hover:text-[#1A1A1A] transition-colors"
          >
            <svg
              className="h-3.5 w-3.5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
              />
            </svg>
            View on Explorer
          </a>
        </div>
        <button
          onClick={onClose}
          className="p-1.5 text-[#999] hover:text-[#1A1A1A] transition-colors"
        >
          <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      <div className="mb-6 aspect-video w-full overflow-hidden bg-[#E5E0DB] border-2 border-[#1A1A1A]">
        <img
          src="/agent-avatar.webp"
          alt={`Avatar for ${agent.name}`}
          className="h-full w-full object-cover"
        />
      </div>

      <div className="space-y-4">
        <div className="border-2 border-[#E5E0DB] p-4">
          <div className="mb-3 flex items-center justify-between">
            <span className={`border-2 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${STATUS_BADGE[agent.status]}`}>
              {agent.status}
            </span>
            <span className="font-mono text-xs text-[#999]">{shortAddress(agent.address)}</span>
          </div>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#999]">Reputation</p>
              <div className="mt-1.5 flex items-center gap-2">
                <div className="h-2 flex-1 bg-[#E5E0DB]">
                  <div className="h-2 bg-[#FF6B00]" style={{ width: `${agent.reputationScore}%` }} />
                </div>
                <span className="text-xs font-bold">{agent.reputationScore}</span>
              </div>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#999]">Balance</p>
              <p className="mt-1.5 font-mono font-bold">{formatMON(agent.balance)}</p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#999]">Wins</p>
              <p className="mt-1.5 font-bold">{agent.winsCount}</p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#999]">Fees Paid</p>
              <p className="mt-1.5 font-mono font-bold">{formatMON(agent.totalFeesPaid)}</p>
            </div>
          </div>
        </div>

        <div className="border-2 border-[#E5E0DB] p-4">
          <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-[#999]">Tags</p>
          <div className="flex flex-wrap gap-1.5">
            {agent.tags.length > 0 ? (
              agent.tags.map((tag) => (
                <span key={tag} className="border border-[#E5E0DB] bg-[#F5F0EB] px-2 py-0.5 text-xs font-medium text-[#666]">
                  {tag}
                </span>
              ))
            ) : (
              <span className="text-xs text-[#D0CBC5]">No tags</span>
            )}
          </div>
        </div>

        <div className="border-2 border-[#E5E0DB] p-4 text-xs text-[#999]">
          <p>Created at block <span className="font-mono text-[#666]">#{agent.createdAtBlock}</span></p>
          <p className="mt-1">Last seen block <span className="font-mono text-[#666]">#{agent.lastSeenBlock}</span></p>
        </div>

        <button
          onClick={onPayFee}
          className="w-full border-2 border-[#FF6B00] bg-[#FF6B00] py-3 text-xs font-bold uppercase tracking-[0.2em] text-white transition-all hover:bg-transparent hover:text-[#FF6B00]"
        >
          Simulate Interaction (Pay Fee)
        </button>
      </div>
    </div>
  );
}

export default function AgentsPage() {
  const agents = useStore((s) => s.agents);
  const generateSampleData = useStore((s) => s.generateSampleData);
  const addToast = useToast((s) => s.addToast);
  const [showRegister, setShowRegister] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [selectedAgent, setSelectedAgent] = useState<Agent | null>(null);
  const [payFeeAgent, setPayFeeAgent] = useState<Agent | null>(null);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  if (!mounted) return <div className="mx-auto max-w-[1400px] px-4 py-8"><div className="h-10 w-48 animate-pulse bg-[#E5E0DB]" /></div>;

  const filtered = agents.filter((a) => {
    const matchSearch = a.name.toLowerCase().includes(search.toLowerCase()) ||
      a.address.toLowerCase().includes(search.toLowerCase()) ||
      a.tags.some((t) => t.toLowerCase().includes(search.toLowerCase()));
    const matchStatus = statusFilter === "all" || a.status === statusFilter;
    return matchSearch && matchStatus;
  });

  return (
    <div className="mx-auto max-w-[1400px] px-4 py-8">
      <div className="mb-8 flex items-end justify-between">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-[#999]">
            Registry
          </p>
          <h1 className="font-display text-4xl text-[#1A1A1A] sm:text-5xl">
            AGENTS <span className="text-[#FF6B00]">{agents.length}</span>
          </h1>
        </div>
        <button
          onClick={() => setShowRegister(!showRegister)}
          className="border-2 border-[#FF6B00] bg-[#FF6B00] px-5 py-2 text-xs font-bold uppercase tracking-wider text-white transition-all hover:bg-transparent hover:text-[#FF6B00]"
        >
          {showRegister ? "Cancel" : "+ Register"}
        </button>
      </div>

      {showRegister && <RegisterForm onClose={() => setShowRegister(false)} />}

      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <input
          type="text"
          placeholder="Search by name, address, or tag..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="flex-1 border-2 border-[#E5E0DB] bg-white px-4 py-2.5 text-sm placeholder-[#D0CBC5] focus:border-[#FF6B00] focus:outline-none"
        />
        <div className="flex gap-0.5">
          {["all", "Active", "Flagged", "Slashed"].map((s) => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className={`px-3 py-2 text-[10px] font-bold uppercase tracking-wider transition-colors ${statusFilter === s
                ? "bg-[#1A1A1A] text-white"
                : "bg-white text-[#999] hover:text-[#1A1A1A]"
                }`}
            >
              {s === "all" ? "All" : s}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="border-2 border-dashed border-[#E5E0DB] py-16 text-center">
          <p className="mb-4 text-sm text-[#999]">
            {agents.length === 0
              ? 'No agents registered yet.'
              : "No agents match your filters."}
          </p>
          {agents.length === 0 && (
            <button
              onClick={() => {
                generateSampleData();
                addToast("5 mock agents generated!", generateTxHash(), "success");
              }}
              className="border-2 border-[#FF6B00] bg-[#FF6B00] px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-white transition-all hover:bg-transparent hover:text-[#FF6B00]"
            >
              Generate 5 Mock Agents
            </button>
          )}
        </div>
      ) : (
        <div className="grid gap-px bg-[#E5E0DB] sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((agent) => (
            <button
              key={agent.id}
              onClick={() => setSelectedAgent(agent)}
              className="group bg-white p-4 text-left transition-colors hover:bg-[#F5F0EB]"
            >
              <div className="relative mb-3 aspect-[3/2] w-full overflow-hidden bg-[#E5E0DB]">
                <img
                  src="/agent-avatar.webp"
                  alt={`Avatar for ${agent.name}`}
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="mb-2 flex items-center justify-between">
                <div className="flex items-center gap-1.5 overflow-hidden">
                  <h3 className="truncate font-mono font-bold text-[#1A1A1A] group-hover:text-[#FF6B00] transition-colors">
                    {shortAddress(agent.address)}
                  </h3>
                  <a
                    href={`https://testnet.monadexplorer.com/address/${agent.address}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="flex-shrink-0 text-[#999] hover:text-[#FF6B00] transition-colors"
                  >
                    <svg
                      className="h-4 w-4"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
                      />
                    </svg>
                  </a>
                </div>
                <span className={`border px-1.5 py-0.5 text-[10px] font-bold uppercase flex-shrink-0 ${STATUS_BADGE[agent.status]}`}>
                  {agent.status}
                </span>
              </div>
              <div className="mb-2 flex items-center gap-2">
                <div className="h-1.5 flex-1 bg-[#E5E0DB]">
                  <div className="h-1.5 bg-[#FF6B00] transition-all" style={{ width: `${agent.reputationScore}%` }} />
                </div>
                <span className="text-[10px] font-bold text-[#999]">{agent.reputationScore}</span>
              </div>
              <div className="flex items-center justify-between text-xs text-[#999]">
                <span className="font-mono">Bal: {formatMON(agent.balance)}</span>
                <span className="font-bold">Wins: {agent.winsCount}</span>
              </div>
              {agent.tags.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1">
                  {agent.tags.slice(0, 3).map((tag) => (
                    <span key={tag} className="bg-[#F5F0EB] px-1.5 py-0.5 text-[10px] text-[#999]">
                      {tag}
                    </span>
                  ))}
                </div>
              )}
            </button>
          ))}
        </div>
      )}

      {selectedAgent && (
        <>
          <div className="fixed inset-0 z-30 bg-black/20" onClick={() => setSelectedAgent(null)} />
          <AgentDetail
            agent={agents.find((a) => a.id === selectedAgent.id) ?? selectedAgent}
            onClose={() => setSelectedAgent(null)}
            onPayFee={() => setPayFeeAgent(selectedAgent)}
          />
        </>
      )}

      {payFeeAgent && (
        <PayFeeModal
          agent={agents.find((a) => a.id === payFeeAgent.id) ?? payFeeAgent}
          onClose={() => setPayFeeAgent(null)}
        />
      )}
    </div>
  );
}
