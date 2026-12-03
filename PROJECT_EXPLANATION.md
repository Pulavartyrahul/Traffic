# Project Explanation — City Traffic Flow Solver (Student & Viva Guide)

**Team:** Digital Dynamos  
**Problem Statement:** 8 — City Traffic Flow Solver  

---

## 1. What Is This Project?

**City Traffic Flow Solver** is a software tool that calculates missing traffic counts on city roads. When traffic cameras or sensors are placed on only *some* roads in a network, our application uses mathematics to figure out how many vehicles per hour are traveling on the remaining unmeasured roads.

---

## 2. Why Did We Build It?

In real cities like **Bengaluru**, installing traffic counters at every single road segment is expensive, and sensors often break or go offline. Instead of guessing, traffic engineers place counters on major entry and exit roads and use **conservation of traffic flow** to calculate the unknown road volumes inside the corridor.

---

## 3. Core Mathematical Idea (In Plain English)

### Conservation of Flow
Cars do not magically appear or disappear inside an intersection. Over an hour:

> **Total Vehicles Entering a Junction = Total Vehicles Leaving That Junction**

In equation form:

$$\text{Incoming Traffic} - \text{Outgoing Traffic} = 0$$

### Tiny Example
Imagine **Junction J1**:
- **100** vehicles/hour enter on road **R1**.
- **40** vehicles/hour leave on road **R3**.
- An unknown number (**R2**) leaves on another road.

Equation:
`100 - 40 - R2 = 0`  
Therefore:  
**`R2 = 60` vehicles/hour.**

---

## 4. How Equations Become a Matrix ($Ax = b$)

When we have 4 or 6 junctions (like Bengaluru's **Outer Ring Road**: Silk Board → Iblur → Bellandur → Kadubeesanahalli → Marathahalli → KR Puram), solving equations by hand is slow. So the computer puts them into a grid called a **matrix**:

- **`A` (Coefficient Matrix):** Each row is one junction. Each column is one unknown road (`+1` if incoming, `-1` if outgoing, `0` if not connected).
- **`b` (Constant Vector):** Known traffic sensor counts moved to the right-hand side.
- **`[A | b]` (Augmented Matrix):** `A` and `b` placed side by side.

---

## 5. How Gaussian Elimination & RREF Solve It

The solver runs **Gaussian Elimination with Partial Pivoting** until `[A | b]` reaches **Reduced Row Echelon Form (RREF)**:

1. **Partial Pivoting:** Swaps rows so the largest number is in the pivot spot. This prevents dividing by zero and reduces rounding mistakes.
2. **Row Reduction:** Eliminates every other number above and below each pivot `1`.
3. **Rank Check:** Compares `rank(A)` (independent equations) with `rank([A | b])` and `n` (number of unknowns):
   - **Unique Solution (`rank(A) = rank([A|b]) = n`):** Every unknown road has one exact flow value.
   - **No Solution (`rank(A) < rank([A|b])`):** The sensor numbers contradict each other (for example, `R1 = 2200` at Hebbal and `R1 = 2650` at Mekhri Circle).
   - **Infinitely Many Solutions (`rank(A) = rank([A|b]) < n`):** There are not enough known sensors to lock down every road, so at least one road becomes a **free variable** (`t`).

---

## 6. Negative Flow Check & Verification

- **Physical Check:** If a one-way road gets a negative mathematical answer (e.g., `-200 veh/hr`), the solver **does not** hide it or set it to zero — it flags it as *physically invalid* for one-directional traffic.
- **Verification Engine:** After solving, the app substitutes every calculated flow back into each junction's original equation and verifies that `Incoming - Outgoing = 0` (within `10⁻⁶` tolerance).

---

## 7. How Frontend, Backend, and Database Work Together

1. **React + Leaflet Frontend:** Renders the dark control center UI, interactive OpenStreetMap Bengaluru map, network builder, Learn & Presentation modes, and keeps calculations hidden until **Solve System** is clicked.
2. **Express.js Backend (`/api/*`):** Validates all inputs, constructs equations, executes Gaussian elimination, and verifies results in separate service modules.
3. **SQLite Database:** Stores saved Bengaluru networks, junctions, roads, and calculation history on disk using relational tables and transactions so nothing is lost when you restart the server or refresh the browser.
