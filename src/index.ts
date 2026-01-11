import { serve } from "bun";
import index from "./index.html";

interface Ballot {
  id: string;
  title: string;
  options: string[];
  votes: Map<string, number[]>;
  closed: boolean;
  creatorSecret: string;
}

const ballots = new Map<string, Ballot>();
const connections = new Map<string, Set<any>>();

function generateCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

function calculateResults(ballot: Ballot) {
  const totals = new Array(ballot.options.length).fill(0);

  ballot.votes.forEach((votes) => {
    votes.forEach((count, i) => {
      totals[i] += count;
    });
  });

  return {
    options: ballot.options,
    votes: totals,
    totalVoters: ballot.votes.size,
  };
}

const server = serve({
  routes: {
    "/": index,

    "/api/ballot": {
      async POST(req) {
        const { title, options } = await req.json();

        if (!title || !options || !Array.isArray(options) || options.length < 2) {
          return new Response(JSON.stringify({ error: "Invalid ballot data" }), { status: 400 });
        }

        let code = generateCode();
        while (ballots.has(code)) {
          code = generateCode();
        }

        const creatorSecret = generateCode();

        const ballot: Ballot = {
          id: code,
          title,
          options,
          votes: new Map(),
          closed: false,
          creatorSecret,
        };

        ballots.set(code, ballot);

        return new Response(JSON.stringify({
          code,
          creatorSecret,
          message: "Ballot created successfully"
        }));
      },
    },

    "/api/ballot/:code": {
      GET(req) {
        const ballot = ballots.get(req.params.code);

        if (!ballot) {
          return new Response(JSON.stringify({ error: "Ballot not found" }), { status: 404 });
        }

        return new Response(JSON.stringify({
          id: ballot.id,
          title: ballot.title,
          options: ballot.options,
          closed: ballot.closed,
          results: ballot.closed ? calculateResults(ballot) : null,
        }));
      },
    },

    "/api/ballot/:code/vote": {
      async POST(req) {
        const ballot = ballots.get(req.params.code);

        if (!ballot) {
          return new Response(JSON.stringify({ error: "Ballot not found" }), { status: 404 });
        }

        if (ballot.closed) {
          return new Response(JSON.stringify({ error: "Ballot is closed" }), { status: 400 });
        }

        const { voterId, votes } = await req.json();

        if (!voterId || !Array.isArray(votes) || votes.length !== ballot.options.length) {
          return new Response(JSON.stringify({ error: "Invalid vote data" }), { status: 400 });
        }

        const totalPoints = votes.reduce((sum, v) => sum + v * v, 0);
        if (totalPoints > 10) {
          return new Response(JSON.stringify({ error: "Exceeded point limit" }), { status: 400 });
        }

        if (ballot.votes.has(voterId)) {
          return new Response(JSON.stringify({ error: "Already voted" }), { status: 400 });
        }

        ballot.votes.set(voterId, votes);

        return new Response(JSON.stringify({ message: "Vote recorded" }));
      },
    },

    "/api/ballot/:code/close": {
      async POST(req) {
        const ballot = ballots.get(req.params.code);

        if (!ballot) {
          return new Response(JSON.stringify({ error: "Ballot not found" }), { status: 404 });
        }

        const { creatorSecret } = await req.json();

        if (creatorSecret !== ballot.creatorSecret) {
          return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 403 });
        }

        ballot.closed = true;

        const wsConnections = connections.get(req.params.code);
        if (wsConnections) {
          const results = calculateResults(ballot);
          wsConnections.forEach((ws) => {
            ws.send(JSON.stringify({ type: "closed", results }));
          });
        }

        return new Response(JSON.stringify({
          message: "Ballot closed",
          results: calculateResults(ballot)
        }));
      },
    },
  },

  websocket: {
    open(ws) {
    },
    message(ws, message) {
      const data = JSON.parse(message as string);

      if (data.type === "subscribe") {
        const ballotCode = data.code;
        if (!connections.has(ballotCode)) {
          connections.set(ballotCode, new Set());
        }
        connections.get(ballotCode)!.add(ws);
        (ws as any).ballotCode = ballotCode;
      }
    },
    close(ws) {
      const ballotCode = (ws as any).ballotCode;
      if (ballotCode && connections.has(ballotCode)) {
        connections.get(ballotCode)!.delete(ws);
      }
    },
  },

  development: process.env.NODE_ENV !== "production" && {
    hmr: true,
    console: true,
  },
});

console.log(`Server running at ${server.url}`);
