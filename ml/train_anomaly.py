import joblib
from sklearn.ensemble import IsolationForest
from preprocessing import load_and_prepare_data

# Load dataset
df, X = load_and_prepare_data("../data/roller_sensor_data.csv")

# Train model
model = IsolationForest(
    n_estimators=100,
    contamination=0.05,
    random_state=42
)

model.fit(X)

# Save model
joblib.dump(model, "../models/anomaly_model.pkl")

print("Anomaly model trained and saved!")