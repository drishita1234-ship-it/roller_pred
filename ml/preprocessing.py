import pandas as pd

def load_and_prepare_data(file_path):
    
    df = pd.read_csv(file_path)

    # Convert timestamp
    df['timestamp'] = pd.to_datetime(df['timestamp'])

    # Drop unnecessary columns for ML
    features = [
        "temperature",
        "vibration",
        "rpm",
        "load",
        "wear",
        "thermal_stress",
        "vibration_spike"
    ]

    X = df[features]

    return df, X