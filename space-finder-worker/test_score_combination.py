"""Total = clip(Bedarf) + Bebauung + Eigene Daten; Bebauung is a ± points balance; classes."""

import unittest

import numpy as np
import pandas as pd

from scoring.scorer import (
    BEBAUUNG_EXCLUSION_FLAGS,
    BEBAUUNG_MODIFIER_KEYS,
    bebauung_score,
    eignungsklasse,
    exclusion_mask,
    total_score,
)

INDEX = pd.RangeIndex(3)


def series(*values, dtype=float):
    return pd.Series(values, index=INDEX, dtype=dtype)


NOT_EXCLUDED = series(False, False, False, dtype=bool)


class TestBebauungScore(unittest.TestCase):
    def test_slope_counts_as_bebauung_modifier(self):
        self.assertIn("w_slope", BEBAUUNG_MODIFIER_KEYS)

    def test_is_the_signed_sum_without_base_or_clip(self):
        deltas = [series(-13.6, 0.0, -40.0), series(5.0, 0.0, -30.0), 0.0, series(4.9, 0.0, 0.0)]
        score = bebauung_score(deltas, {"w_vegetation": 0.2, "w_tempo30": 0.1}, NOT_EXCLUDED)
        np.testing.assert_allclose(score.tolist(), [-3.7, 0.0, -70.0])

    def test_nan_when_nothing_weighted(self):
        score = bebauung_score([0.0, 0.0], {"w_cyclepath": 0.2, "w_slope": 0}, NOT_EXCLUDED)
        self.assertTrue(score.isna().all())

    def test_nan_on_exclusion(self):
        excluded = series(False, True, False, dtype=bool)
        score = bebauung_score([series(2.0, 2.0, 2.0)], {"w_parken": 0.1}, excluded)
        self.assertEqual(score.iloc[0], 2.0)
        self.assertTrue(np.isnan(score.iloc[1]))


class TestExclusionMask(unittest.TestCase):
    def test_courtyard_is_a_buildability_exclusion(self):
        df = pd.DataFrame({"gebaeude": [False, False], "hinterhof": [True, False]}, index=pd.RangeIndex(2))
        self.assertEqual(exclusion_mask(df, BEBAUUNG_EXCLUSION_FLAGS).tolist(), [True, False])

    def test_missing_flag_columns_count_as_false(self):
        df = pd.DataFrame({"gebaeude": [False, True]}, index=pd.RangeIndex(2))
        self.assertEqual(exclusion_mask(df).tolist(), [False, True])


class TestTotalScore(unittest.TestCase):
    def test_total_is_the_sum_of_the_parts(self):
        total = total_score(series(100.0, 60.0, 30.0), series(-3.7, 10.0, np.nan),
                            series(0.0, 5.0, 0.0), NOT_EXCLUDED)
        np.testing.assert_allclose(total.tolist(), [96.3, 75.0, 30.0])

    def test_bedarf_is_clipped_before_bebauung_is_added(self):
        # Bedarf arrives clipped to 100 (its own clip), so a Bebauung penalty stays visible.
        total = total_score(series(100.0, 0.0, 50.0), series(-10.0, -10.0, 80.0),
                            series(0.0, 0.0, 0.0), NOT_EXCLUDED)
        np.testing.assert_allclose(total.tolist(), [90.0, 0.0, 100.0])

    def test_missing_parts_count_as_zero(self):
        total = total_score(series(np.nan, 40.0, np.nan), series(12.0, np.nan, np.nan),
                            series(np.nan, np.nan, 3.0), NOT_EXCLUDED)
        np.testing.assert_allclose(total.tolist(), [12.0, 40.0, 3.0])

    def test_exclusion_sets_zero(self):
        excluded = series(True, False, False, dtype=bool)
        total = total_score(series(80.0, 80.0, 80.0), series(5.0, 5.0, 5.0),
                            series(0.0, 0.0, 0.0), excluded)
        self.assertEqual(total.tolist(), [0.0, 85.0, 85.0])


class TestEignungsklasse(unittest.TestCase):
    def test_zero_without_exclusion_is_schlecht(self):
        klasse = eignungsklasse(series(0.0, 0.0, 85.0), series(False, True, False, dtype=bool))
        self.assertEqual(klasse.tolist(), ["schlecht", "ausgeschlossen", "sehr gut"])

    def test_class_bounds(self):
        klasse = eignungsklasse(series(40.0, 60.0, 80.0), NOT_EXCLUDED)
        self.assertEqual(klasse.tolist(), ["schlecht", "mittel", "gut"])


if __name__ == "__main__":
    unittest.main()
