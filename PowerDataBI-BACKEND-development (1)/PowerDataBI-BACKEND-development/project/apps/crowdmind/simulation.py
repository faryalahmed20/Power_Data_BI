from random import Random


def campaign_result(purchases, average_order_value, spend):
    revenue = round(purchases * average_order_value, 2) if purchases is not None else None
    return {
        "simulated_purchases": purchases,
        "historical_aov": average_order_value,
        "estimated_revenue": revenue,
        "estimated_roas": revenue / spend if revenue is not None and spend > 0 else None,
        "estimated_return_after_ad_spend": round(revenue - spend, 2) if revenue is not None else None,
    }


def simulate_campaign(days, customer_count, campaign, average_order_value):
    """Return a single modeled run with fixed shopper positions and daily counts."""
    days = int(days)
    customer_count = int(customer_count)
    if not 1 <= days <= 365:
        raise ValueError("Simulation duration must be between 1 and 365 days.")
    if not 1 <= customer_count <= 10_000:
        raise ValueError("Total Virtual Customers must be between 1 and 10,000.")

    if average_order_value is None:
        return None

    rng = Random(42)
    visible_count = min(200, customer_count)
    frames = [{"states": [0] * visible_count, "counts": [customer_count, 0, 0, 0, 0, 0]}
              for _ in range(days)]
    if campaign["status"] != "optimized" or campaign["budget"] <= 0:
        return {"customer_count": customer_count, "days": frames}

    # One purchase per shopper at most. Non-purchase outcomes use illustrative
    # funnel weights because purchase records do not provide ad-event history.
    expected_purchases = campaign["estimated_revenue"] / average_order_value if average_order_value > 0 else 0
    purchase_probability = min(1, max(0, expected_purchases / customer_count))
    paths = ((1,), (1, 2), (1, 2, 3), (1, 2, 5), ())
    for shopper in range(customer_count):
        path = (1, 2, 3, 4) if rng.random() < purchase_probability else rng.choices(
            paths, weights=(20, 10, 15, 5, 50)
        )[0]
        transition_days = sorted(rng.randrange(days) for _ in path)
        state = 0
        for day, next_state in zip(transition_days, path):
            frames[day]["counts"][state] -= 1
            frames[day]["counts"][next_state] += 1
            state = next_state
        if shopper < visible_count:
            transitions = iter(zip(transition_days, path))
            pending = next(transitions, None)
            state = 0
            for day, frame in enumerate(frames):
                while pending and pending[0] == day:
                    state = pending[1]
                    pending = next(transitions, None)
                frame["states"][shopper] = state

    for day in range(1, days):
        # Each frame started with the full population in state zero.
        previous = frames[day - 1]["counts"]
        counts = frames[day]["counts"]
        counts[0] -= customer_count
        frames[day]["counts"] = [count + prior for count, prior in zip(counts, previous)]
    return {"customer_count": customer_count, "days": frames}
