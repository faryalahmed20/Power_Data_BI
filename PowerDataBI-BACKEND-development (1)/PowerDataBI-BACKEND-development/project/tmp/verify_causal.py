import json
from django.test import RequestFactory
from project.apps.dashboard.views.dashboard import DashboardViewSet
from apps.dashboard.models.dashboard import Dashboard
from django.contrib.auth.models import User

# Setup
rf = RequestFactory()
dashboard = Dashboard.objects.get(id=1)
user = User.objects.first() # Use any user for the request
viewset = DashboardViewSet.as_view({'post': 'causal_analysis'})

print("--- Testing Causal Analysis Endpoint ---")
request = rf.post('/api/dashboard/1/causal-analysis/', data={}, content_type='application/json')
request.user = user
response = viewset(request, pk=1, business_id=1)

print(f"Status: {response.status_code}")
print(f"Outcome Column: {response.data.get('data', {}).get('outcome_column')}")
drivers = response.data.get('data', {}).get('drivers', [])
print(f"Drivers found: {len(drivers)}")
if drivers:
    print(f"Top Driver: {drivers[0]['column_name']} (Strength: {drivers[0]['strength']}%)")

print("\n--- Testing Slider Simulation Endpoint ---")
viewset_sim = DashboardViewSet.as_view({'post': 'simulate_causal_impact'})
# Simulate 10% increase in the top driver
if drivers:
    top_driver_name = drivers[0]['column_name']
    sim_data = {
        "outcome_column": response.data['data']['outcome_column'],
        "drivers": drivers,
        "adjustments": {
            top_driver_name: 100.0 # Absolute change
        }
    }
    request_sim = rf.post('/api/dashboard/1/causal-analysis/simulate/', data=json.dumps(sim_data), content_type='application/json')
    request_sim.user = user
    response_sim = viewset_sim(request_sim, pk=1, business_id=1)
    
    print(f"Status: {response_sim.status_code}")
    if response_sim.status_code == 200:
        sim_res = response_sim.data.get('data', {})
        print(f"Predicted Value: {sim_res.get('predicted_value')}")
        print(f"Impact: {sim_res.get('impact_percent')}%")
        print(f"Confidence Interval: {sim_res.get('confidence_interval')}")
    else:
        print(f"Error: {response_sim.data}")
else:
    print("No drivers available to test simulation.")
