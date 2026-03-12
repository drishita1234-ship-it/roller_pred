import joblib
import pandas as pd

df = pd.read_csv("../data/roller_sensor_data.csv")

sample = df.iloc[0:1]

features = [
    "temperature",
    "vibration",
    "rpm",
    "load",
    "wear",
    "thermal_stress",
    "vibration_spike"
]

X = sample[features]

anomaly_model = joblib.load("../models/anomaly_model.pkl")
rul_model = joblib.load("../models/rul_model.pkl")

anomaly = anomaly_model.predict(X)
rul = rul_model.predict(X)

print("Anomaly:", anomaly)
print("Predicted Remaining Life:", rul)