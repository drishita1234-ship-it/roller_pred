import joblib
import pandas as pd
import numpy as np
from sklearn.model_selection import train_test_split
from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import mean_squared_error
from preprocessing import load_and_prepare_data

# Load dataset
df, X = load_and_prepare_data("../data/roller_sensor_data.csv")

y = df["remaining_life"]

# Split dataset
X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, random_state=42
)

# Train model
model = RandomForestRegressor(
    n_estimators=200,
    max_depth=10,
    random_state=42
)

model.fit(X_train, y_train)

# Predict
pred = model.predict(X_test)

# Calculate RMSE
rmse = np.sqrt(mean_squared_error(y_test, pred))

print("RUL RMSE:", rmse)

# Save model
joblib.dump(model, "../models/rul_model.pkl")

print("RUL model saved!")