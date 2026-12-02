# 14 Sequence: My Crops

> **Implements:** Issue #167 · [A8](../architecture/endpoints.md) · [A9](../architecture/screens.md) · [A12](../architecture/security.md)

**At a glance**

- **What it is:** the Home child screen for a farmer's crop profiles and dated notes.
- **In plain words:** the phone uses the existing FARMER session, the backend filters profiles and notes by that token's owner id, and Oracle supplies saved timestamps.
- **Related files:** [database.md](../architecture/database.md) · [08-activity-farmer-flow.md](08-activity-farmer-flow.md)

```mermaid
sequenceDiagram
  actor Farmer
  participant Home as Home screen
  participant App as My Crops screen
  participant API as FastAPI
  participant DB as Oracle

  Farmer->>Home: Open My Crops
  Home->>App: Navigate to #/my-crops
  App->>API: GET /api/my-crops with FARMER token
  API->>DB: Select crop_profiles where owner_id = token sub
  API->>DB: Select crop_notes joined to owned profiles
  DB-->>API: Profiles and notes newest first
  API-->>App: Crop profiles with saved timestamps
  App-->>Farmer: Show list or honest empty state

  opt Add a crop with optional farm
    Farmer->>App: Submit crop, nickname, locality and farm id
    App->>API: POST /api/my-crops
    API->>DB: Check farm_id and owner_id when supplied
    alt Farm is not owned
      API-->>App: 404 Farm not found
    else Farm is owned or not selected
      API->>DB: Insert crop_profiles with owner_id from token
      DB-->>API: profile_id and date_added
      API-->>App: 201 saved profile
      App-->>Farmer: Show saved crop profile
    end
  end

  opt Add a dated note
    Farmer->>App: Submit note text
    App->>API: POST /api/my-crops/profile_id/notes
    API->>DB: Check profile_id and owner_id
    alt Profile is missing or belongs to another farmer
      API-->>App: 404 Crop not found
    else Profile is owned by caller
      API->>DB: Insert crop_notes with Oracle SYSTIMESTAMP
      DB-->>API: note_id and noted_at
      API-->>App: 201 saved note and timestamp
      App-->>Farmer: Display note as text with saved date
    end
  end

  opt Start a report for one saved crop
    Farmer->>App: Choose Start a report for this crop
    App->>Home: Navigate to existing Report tab with crop selected
    Home-->>Farmer: Show existing problem-type step
  end
```

A failed list request is an error with retry, not an empty list. No route accepts a client-supplied owner id or GPS coordinates. The four bottom tabs remain Home, Report, My Reports and Help.
