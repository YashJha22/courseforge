from datetime import datetime, timedelta
from typing import Tuple

class SM2Service:
    """
    SuperMemo-2 (SM-2) Spaced Repetition Algorithm.
    Ratings:
      0: Complete blackout
      1: Incorrect response; correct answer seemed easy upon seeing it
      2: Incorrect response; correct answer remembered
      3: Correct response with serious difficulty
      4: Correct response after hesitation
      5: Perfect response with effortless recall
    """
    @staticmethod
    def calculate_next_review(
        rating: int,
        repetition_number: int,
        previous_interval_days: float,
        previous_ease_factor: float
    ) -> Tuple[int, float, float, datetime]:
        """
        Returns (new_repetition_number, new_interval_days, new_ease_factor, next_review_datetime).
        """
        # Clamp rating 0-5
        q = max(0, min(5, rating))

        # Ease factor update
        # EF' = EF + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02))
        new_ef = previous_ease_factor + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02))
        if new_ef < 1.3:
            new_ef = 1.3

        if q < 3:
            # Failed recall: reset repetitions to 0, review again tomorrow (interval = 1 day)
            new_reps = 0
            new_interval = 1.0
        else:
            # Successful recall
            if repetition_number == 0:
                new_interval = 1.0
            elif repetition_number == 1:
                new_interval = 6.0
            else:
                new_interval = round(previous_interval_days * new_ef, 1)
            new_reps = repetition_number + 1

        next_date = datetime.utcnow() + timedelta(days=new_interval)
        return new_reps, new_interval, round(new_ef, 2), next_date
