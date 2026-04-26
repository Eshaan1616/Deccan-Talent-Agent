# 🚀 AI Talent Scouting & Engagement Agent

## 🧠 Overview

Recruiters spend hours filtering candidates and still struggle to identify who is both a strong match and genuinely interested.

This project is an **AI-powered Talent Scouting Agent** that automates:

* Candidate matching
* Interest prediction
* Recruiter outreach simulation

It takes a **Job Description (JD)** as input and produces a **ranked shortlist of candidates** with explainable scores and realistic engagement simulation.

---

## ✨ Key Features

### 🔍 Intelligent Candidate Matching

* Deterministic scoring based on:

  * Skill overlap between job requirements and candidates
  * Experience alignment with required years
  * Partial matching for related technologies

---

### 📊 Explainable Decision System

Each candidate includes:

* Match Score
* Interest Score
* Final Score
* Matched & missing skills
* Natural language explanation

---

### 💬 Conversational Outreach Simulation

* Generates personalized recruiter messages
* Simulates candidate responses:

  * Interested
  * Maybe
  * Not Interested

---

### 🏆 Final Ranking System

```text id="eqj7b7"
Final Score = 0.7 × Match Score + 0.3 × Interest Score
```

---

## 🏗️ System Architecture

### 🔹 Core Talent Agent (Used in Demo)

* Job Parsing → Extracts role, skills, experience
* Candidate Matching → Computes scores
* Ranking Engine → Orders candidates
* Outreach Simulator → Predicts engagement

---

### 🔹 Underlying AI Infrastructure (From AidBot)

This project builds on an existing **retrieval-augmented architecture**, including:

* Document ingestion pipeline
* Embedding generation
* Vector-style storage and retrieval
* Structured agent orchestration

These components enable:

* Semantic understanding of data
* Scalable candidate retrieval
* Future integration with resume/document sources

👉 While the current MVP uses structured candidate data, the system is designed to extend into **semantic search over real-world datasets**.

---

## 🔄 Workflow

1. User inputs Job Description
2. System parses role, skills, experience
3. Candidates are loaded from structured dataset
4. Matching engine computes scores
5. Outreach simulation predicts engagement
6. Candidates are ranked and displayed

---

## ⚙️ Tech Stack

### Backend

* Python
* FastAPI

### AI Infrastructure

* Embeddings pipeline
* Vector-style storage (RAG foundation)

### Frontend

* React (Vite)
* Tailwind CSS

### Storage

* JSON (current MVP)
* Extensible to vector databases

---

## ▶️ How to Run Locally

### Backend

```bash id="z5l0fh"
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

---

### Frontend

```bash id="cwli5o"
cd frontend
npm install
npm run dev
```

---

### Open App

```text id="8dfr7d"
http://localhost:5173
```

---

## 📡 API Endpoints

* `POST /jobs` → Create job
* `POST /matching/run` → Run matching + ranking
* `POST /outreach/simulate` → Simulate outreach

---

## 📥 Sample Input

```text id="2j1rpd"
Backend Engineer with Python, FastAPI, SQL, AWS, Docker. 3+ years experience.
```

---

## 📤 Sample Output

```json id="nfc0cp"
{
  "name": "Asha Rao",
  "match_score": 1.0,
  "interest_score": 0.9,
  "final_score": 0.97,
  "status": "Highly Recommended"
}
```

---

## 💡 Why This Project Stands Out

* Combines **rule-based decision systems with AI infrastructure**
* Built on top of a **retrieval-augmented architecture**
* Designed for **scalability to real-world hiring data**
* Provides **explainable and actionable outputs**

---

## 🚀 Future Improvements

* Resume parsing using embeddings
* Vector database integration (Pinecone, FAISS)
* Semantic candidate search
* Automated outreach channels (email, WhatsApp)
* Recruiter analytics dashboard

---

## 👨‍💻 Author

**Eshaan Mishra**
GitHub: https://github.com/Eshaan1616

---

## 🏁 Conclusion

This system demonstrates how AI can transform hiring workflows by combining:

* Deterministic decision-making
* Semantic data processing
* Human-like engagement simulation

👉 Bridging structured logic with scalable AI infrastructure.
