import requests
import json

url = 'http://127.0.0.1:8000/predict'

# Test RLR-001 with normal readings
data1 = {
    'roller_id': 'RLR-001',
    'temperature': 475,
    'vibration': 0.18,
    'rpm': 114,
    'load': 0.45,
    'wear': 0.01,
    'thermal_stress': 0.38,
    'vibration_spike': 0
}

# Test RLR-002 with higher vibration and wear
data2 = {
    'roller_id': 'RLR-002',
    'temperature': 500,
    'vibration': 0.35,
    'rpm': 120,
    'load': 0.55,
    'wear': 0.08,
    'thermal_stress': 0.50,
    'vibration_spike': 1
}

# Test RLR-003 with even more degradation
data3 = {
    'roller_id': 'RLR-003',
    'temperature': 510,
    'vibration': 0.60,
    'rpm': 100,
    'load': 0.75,
    'wear': 0.25,
    'thermal_stress': 0.65,
    'vibration_spike': 1
}

print('=' * 60)
print('Testing RLR-001 (normal readings):')
print('=' * 60)
resp1 = requests.post(url, json=data1)
result1 = resp1.json()
print(json.dumps(result1, indent=2))

print('\n' + '=' * 60)
print('Testing RLR-002 (degraded readings):')
print('=' * 60)
resp2 = requests.post(url, json=data2)
result2 = resp2.json()
print(json.dumps(result2, indent=2))

print('\n' + '=' * 60)
print('Testing RLR-003 (severely degraded readings):')
print('=' * 60)
resp3 = requests.post(url, json=data3)
result3 = resp3.json()
print(json.dumps(result3, indent=2))

print('\n' + '=' * 60)
print('COMPARISON:')
print('=' * 60)
print(f'RLR-001 RUL: {result1["remaining_life"]:.2f} | Health: {result1["health_score"]:.2f} | Status: {result1["status"]}')
print(f'RLR-002 RUL: {result2["remaining_life"]:.2f} | Health: {result2["health_score"]:.2f} | Status: {result2["status"]}')
print(f'RLR-003 RUL: {result3["remaining_life"]:.2f} | Health: {result3["health_score"]:.2f} | Status: {result3["status"]}')

print('\n' + '=' * 60)
print('VALUES ARE DIFFERENT:')
print('=' * 60)
if result1["remaining_life"] != result2["remaining_life"] and result2["remaining_life"] != result3["remaining_life"]:
    print('✓ API is producing different predictions for different inputs')
else:
    print('✗ ERROR: API is returning identical predictions!')
