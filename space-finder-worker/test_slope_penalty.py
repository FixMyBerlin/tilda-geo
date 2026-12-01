"""Slope ("Geländeneigung") as a penalty: curve, missing elevation and the > 10° exclusion."""

import unittest

import numpy as np
import pandas as pd

from scoring.scorer import slope_penalty, slope_too_steep


def degrees(*values):
    return pd.Series(values, dtype=float)


class TestSlopePenalty(unittest.TestCase):
    def test_no_penalty_up_to_2_degrees(self):
        self.assertEqual(slope_penalty(degrees(0.0, 1.0, 2.0), 0.1).tolist(), [0.0, 0.0, 0.0])

    def test_rises_to_full_penalty_at_10_degrees(self):
        # w_slope 0.1 → up to 10 points: 5° = 40 % of it (score 60), 10° = all of it.
        penalty = slope_penalty(degrees(3.5, 5.0, 7.5, 10.0), 0.1)
        np.testing.assert_allclose(penalty.tolist(), [-2.0, -4.0, -7.0, -10.0])

    def test_scales_with_weight(self):
        np.testing.assert_allclose(slope_penalty(degrees(5.0, 12.0), 0.3).tolist(), [-12.0, -30.0])

    def test_missing_elevation_has_no_penalty_value(self):
        penalty = slope_penalty(degrees(np.nan, 4.0), 0.1)
        self.assertTrue(np.isnan(penalty.iloc[0]))
        self.assertLess(penalty.iloc[1], 0.0)


class TestSlopeTooSteep(unittest.TestCase):
    def test_excludes_above_10_degrees_only(self):
        steep = slope_too_steep(degrees(2.0, 9.9, 10.0, 10.1, 25.0))
        self.assertEqual(steep.tolist(), [False, False, False, True, True])

    def test_missing_elevation_is_not_excluded(self):
        self.assertEqual(slope_too_steep(degrees(np.nan)).tolist(), [False])


if __name__ == "__main__":
    unittest.main()
