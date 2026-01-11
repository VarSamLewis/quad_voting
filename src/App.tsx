import { useState, useEffect } from "react";
import "./index.css";

type Screen = "home" | "create" | "enter" | "vote" | "results";

interface BallotData {
  code: string;
  title: string;
  options: string[];
  closed: boolean;
  creatorSecret?: string;
}

export function App() {
  const [screen, setScreen] = useState<Screen>("home");
  const [ballot, setBallot] = useState<BallotData | null>(null);

  return (
    <div className="app">
      {screen === "home" && <HomeScreen setScreen={setScreen} />}
      {screen === "create" && <CreateScreen setScreen={setScreen} setBallot={setBallot} />}
      {screen === "enter" && <EnterCodeScreen setScreen={setScreen} setBallot={setBallot} />}
      {screen === "vote" && ballot && <VoteScreen ballot={ballot} setScreen={setScreen} />}
      {screen === "results" && ballot && <ResultsScreen ballot={ballot} />}
    </div>
  );
}

function HomeScreen({ setScreen }: { setScreen: (s: Screen) => void }) {
  return (
    <div className="screen">
      <h1>Quadratic Voting</h1>
      <div className="button-group">
        <button onClick={() => setScreen("create")}>Create Ballot</button>
        <button onClick={() => setScreen("enter")}>Enter Code</button>
      </div>
    </div>
  );
}

function CreateScreen({ setScreen, setBallot }: { setScreen: (s: Screen) => void, setBallot: (b: BallotData) => void }) {
  const [title, setTitle] = useState("");
  const [options, setOptions] = useState(["", ""]);
  const [error, setError] = useState("");
  const [created, setCreated] = useState(false);
  const [ballotCode, setBallotCode] = useState("");
  const [creatorSecret, setCreatorSecret] = useState("");

  const addOption = () => setOptions([...options, ""]);
  const updateOption = (index: number, value: string) => {
    const newOptions = [...options];
    newOptions[index] = value;
    setOptions(newOptions);
  };
  const removeOption = (index: number) => {
    if (options.length > 2) {
      setOptions(options.filter((_, i) => i !== index));
    }
  };

  const createBallot = async () => {
    const validOptions = options.filter(o => o.trim());
    if (!title.trim() || validOptions.length < 2) {
      setError("Need title and at least 2 options");
      return;
    }

    try {
      const res = await fetch("/api/ballot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, options: validOptions }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error);
        return;
      }

      setBallotCode(data.code);
      setCreatorSecret(data.creatorSecret);
      setCreated(true);
      setBallot({ code: data.code, title, options: validOptions, closed: false, creatorSecret: data.creatorSecret });
    } catch (err) {
      setError("Failed to create ballot");
    }
  };

  if (created) {
    return (
      <div className="screen">
        <h1>Ballot Created</h1>
        <div className="info-box">
          <p><strong>Ballot Code:</strong> {ballotCode}</p>
          <p><strong>Creator Secret:</strong> {creatorSecret}</p>
          <p className="note">Share the ballot code with voters. Keep the creator secret to close the ballot.</p>
        </div>
        <div className="button-group">
          <button onClick={() => setScreen("results")}>Go to Results</button>
          <button onClick={() => setScreen("home")} className="btn-secondary">Done</button>
        </div>
      </div>
    );
  }

  return (
    <div className="screen">
      <h1>Create Ballot</h1>
      {error && <p className="error">{error}</p>}

      <input
        type="text"
        placeholder="Ballot title"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        className="input-title"
      />

      <div className="options-list">
        {options.map((opt, i) => (
          <div key={i} className="option-input">
            <input
              type="text"
              placeholder={`Option ${i + 1}`}
              value={opt}
              onChange={(e) => updateOption(i, e.target.value)}
            />
            {options.length > 2 && (
              <button onClick={() => removeOption(i)} className="btn-small">Remove</button>
            )}
          </div>
        ))}
      </div>

      <div className="button-group">
        <button onClick={addOption} className="btn-secondary">Add Option</button>
        <button onClick={createBallot}>Create</button>
        <button onClick={() => setScreen("home")} className="btn-secondary">Cancel</button>
      </div>
    </div>
  );
}

function EnterCodeScreen({ setScreen, setBallot }: { setScreen: (s: Screen) => void, setBallot: (b: BallotData) => void }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");

  const joinBallot = async () => {
    if (!code.trim()) {
      setError("Enter a ballot code");
      return;
    }

    try {
      const res = await fetch(`/api/ballot/${code.toUpperCase()}`);
      const data = await res.json();

      if (!res.ok) {
        setError(data.error);
        return;
      }

      setBallot(data);

      if (data.closed) {
        setScreen("results");
      } else {
        setScreen("vote");
      }
    } catch (err) {
      setError("Failed to load ballot");
    }
  };

  return (
    <div className="screen">
      <h1>Enter Ballot Code</h1>
      {error && <p className="error">{error}</p>}

      <input
        type="text"
        placeholder="XXXXXX"
        value={code}
        onChange={(e) => setCode(e.target.value.toUpperCase())}
        maxLength={6}
        className="input-code"
      />

      <div className="button-group">
        <button onClick={joinBallot}>Join</button>
        <button onClick={() => setScreen("home")} className="btn-secondary">Cancel</button>
      </div>
    </div>
  );
}

function VoteScreen({ ballot, setScreen }: { ballot: BallotData, setScreen: (s: Screen) => void }) {
  const [votes, setVotes] = useState<number[]>(new Array(ballot.options.length).fill(0));
  const [error, setError] = useState("");
  const [voted, setVoted] = useState(false);

  const pointsUsed = votes.reduce((sum, v) => sum + v * v, 0);
  const pointsLeft = 10 - pointsUsed;

  const incrementVote = (index: number) => {
    const newVotes = [...votes];
    const currentCost = votes[index] * votes[index];
    const newCost = (votes[index] + 1) * (votes[index] + 1);
    const costDiff = newCost - currentCost;

    if (pointsUsed + costDiff <= 10) {
      newVotes[index]++;
      setVotes(newVotes);
    }
  };

  const decrementVote = (index: number) => {
    if (votes[index] > 0) {
      const newVotes = [...votes];
      newVotes[index]--;
      setVotes(newVotes);
    }
  };

  const submitVote = async () => {
    let voterId = localStorage.getItem(`voter_${ballot.code}`);
    if (!voterId) {
      voterId = `voter_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      localStorage.setItem(`voter_${ballot.code}`, voterId);
    }

    try {
      const res = await fetch(`/api/ballot/${ballot.code}/vote`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ voterId, votes }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error);
        return;
      }

      setVoted(true);
    } catch (err) {
      setError("Failed to submit vote");
    }
  };

  if (voted) {
    return (
      <div className="screen">
        <h1>Vote Submitted</h1>
        <p>Your vote has been recorded. Results will be shown when the ballot is closed.</p>
        <button onClick={() => setScreen("home")}>Done</button>
      </div>
    );
  }

  return (
    <div className="screen">
      <h1>{ballot.title}</h1>
      <p className="points-info">Points left: {pointsLeft} / 10</p>
      {error && <p className="error">{error}</p>}

      <div className="vote-options">
        {ballot.options.map((option, i) => {
          const cost = votes[i] * votes[i];
          const nextCost = (votes[i] + 1) * (votes[i] + 1);

          return (
            <div key={i} className="vote-option">
              <div className="option-header">
                <span className="option-name">{option}</span>
                <span className="vote-count">{votes[i]} votes ({cost} pts)</span>
              </div>
              <div className="vote-controls">
                <button onClick={() => decrementVote(i)} disabled={votes[i] === 0}>-</button>
                <button onClick={() => incrementVote(i)} disabled={pointsUsed + (nextCost - cost) > 10}>+</button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="button-group">
        <button onClick={submitVote} disabled={pointsUsed === 0}>Submit Vote</button>
        <button onClick={() => setScreen("home")} className="btn-secondary">Cancel</button>
      </div>
    </div>
  );
}

function ResultsScreen({ ballot }: { ballot: BallotData }) {
  const [results, setResults] = useState<any>(null);
  const [ws, setWs] = useState<WebSocket | null>(null);
  const [showCloseForm, setShowCloseForm] = useState(false);
  const [closeSecret, setCloseSecret] = useState(ballot.creatorSecret || "");
  const [closeError, setCloseError] = useState("");

  useEffect(() => {
    const fetchResults = async () => {
      const res = await fetch(`/api/ballot/${ballot.code}`);
      const data = await res.json();
      if (data.closed && data.results) {
        setResults(data.results);
      }
    };

    fetchResults();

    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const socket = new WebSocket(`${protocol}//${window.location.host}`);

    socket.onopen = () => {
      socket.send(JSON.stringify({ type: "subscribe", code: ballot.code }));
    };

    socket.onmessage = (event) => {
      const data = JSON.parse(event.data);
      if (data.type === "closed") {
        setResults(data.results);
      }
    };

    setWs(socket);

    return () => {
      socket.close();
    };
  }, [ballot.code]);

  const closeBallot = async () => {
    try {
      const res = await fetch(`/api/ballot/${ballot.code}/close`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ creatorSecret: closeSecret }),
      });
      const data = await res.json();

      if (!res.ok) {
        setCloseError(data.error);
        return;
      }

      setResults(data.results);
      setShowCloseForm(false);
    } catch (err) {
      setCloseError("Failed to close ballot");
    }
  };

  if (!results) {
    return (
      <div className="screen">
        <h1>{ballot.title}</h1>
        <p>Waiting for results...</p>

        {!ballot.closed && (
          <>
            {!showCloseForm ? (
              <div className="button-group">
                <button onClick={() => setShowCloseForm(true)}>Close Ballot</button>
              </div>
            ) : (
              <div className="close-form">
                {closeError && <p className="error">{closeError}</p>}
                <input
                  type="text"
                  placeholder="Enter creator secret"
                  value={closeSecret}
                  onChange={(e) => setCloseSecret(e.target.value.toUpperCase())}
                  maxLength={6}
                  className="input-code"
                />
                <div className="button-group">
                  <button onClick={closeBallot}>Confirm Close</button>
                  <button onClick={() => setShowCloseForm(false)} className="btn-secondary">Cancel</button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    );
  }

  const maxVotes = Math.max(...results.votes);
  const winner = results.options[results.votes.indexOf(maxVotes)];

  return (
    <div className="screen">
      <h1>{ballot.title}</h1>
      <h2>Results</h2>
      <p className="winner">Winner: {winner}</p>
      <p>Total voters: {results.totalVoters}</p>

      <div className="results-list">
        {results.options.map((option: string, i: number) => (
          <div key={i} className="result-item">
            <span className="result-name">{option}</span>
            <span className="result-votes">{results.votes[i]} votes</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default App;
