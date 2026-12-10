"""
train_model.py
--------------
End-to-end Machine Learning training script for:
    HOUSE PRICE PREDICTION USING MACHINE LEARNING

Steps performed:
1. Load housing CSV dataset using Pandas.
2. Clean data (normalize types, impute missing values, remove duplicates & IQR outliers).
3. Select input features (X) and target Price (y).
4. Split dataset into 80% training and 20% testing subsets.
5. Build a Scikit-learn Pipeline with OneHotEncoder + Multiple Linear Regression.
6. Evaluate R2 Score, MSE, and RMSE on the held-out test set.
7. Save trained model artifact to model/house_model.pkl via Joblib.
8. Generate static Matplotlib/Seaborn visualizations and evaluation report.
"""

import json
import os
import joblib
import matplotlib
import numpy as np
import pandas as pd
import seaborn as sns
from sklearn.compose import ColumnTransformer
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATASET_PATH = os.path.join(BASE_DIR, "dataset", "house_data.csv")
MODEL_DIR = os.path.join(BASE_DIR, "model")
MODEL_PATH = os.path.join(MODEL_DIR, "house_model.pkl")
IMAGES_DIR = os.path.join(BASE_DIR, "static", "images")
REPORTS_DIR = os.path.join(BASE_DIR, "reports")
METRICS_PATH = os.path.join(REPORTS_DIR, "model_metrics.json")

REQUIRED_COLUMNS = ["Area", "Bedrooms", "Bathrooms", "Location", "Age", "Parking", "Price"]


def clean_housing_dataframe(df: pd.DataFrame) -> tuple[pd.DataFrame, dict]:
    """Run reproducible 6-step data cleaning and return cleaned DataFrame + audit report."""
    before_rows = int(len(df))
    missing_before = int(df[REQUIRED_COLUMNS].isna().sum().sum())
    duplicates_before = int(df.duplicated().sum())

    cleaned = df[REQUIRED_COLUMNS].copy()

    # 1. Data type correction & string normalization
    for num_col in ["Area", "Bedrooms", "Bathrooms", "Age", "Price"]:
        cleaned[num_col] = pd.to_numeric(cleaned[num_col], errors="coerce")

    cleaned["Location"] = cleaned["Location"].astype(str).str.strip().str.title()
    cleaned.loc[cleaned["Location"].isin(["Nan", "None", ""]), "Location"] = np.nan

    cleaned["Parking"] = (
        cleaned["Parking"]
        .astype(str)
        .str.strip()
        .str.lower()
        .map({"yes": "Yes", "y": "Yes", "1": "Yes", "no": "No", "n": "No", "0": "No"})
    )

    # 2. Missing value handling (drop rows missing target Price; median/mode impute features)
    cleaned = cleaned.dropna(subset=["Price"])
    for num_col in ["Area", "Bedrooms", "Bathrooms", "Age"]:
        cleaned[num_col] = cleaned[num_col].fillna(cleaned[num_col].median())
    cleaned["Location"] = cleaned["Location"].fillna(cleaned["Location"].mode().iloc[0])
    cleaned["Parking"] = cleaned["Parking"].fillna(cleaned["Parking"].mode().iloc[0])

    # 3. Duplicate removal
    cleaned = cleaned.drop_duplicates().reset_index(drop=True)

    # 4. Outlier detection & removal (1.5 x IQR on Price and Area)
    def iqr_mask(series: pd.Series) -> pd.Series:
        q1, q3 = series.quantile(0.25), series.quantile(0.75)
        iqr = q3 - q1
        return (series >= q1 - 1.5 * iqr) & (series <= q3 + 1.5 * iqr)

    mask = iqr_mask(cleaned["Price"]) & iqr_mask(cleaned["Area"])
    outliers_removed = int((~mask).sum())
    cleaned = cleaned[mask].reset_index(drop=True)

    report = {
        "before_rows": before_rows,
        "after_rows": int(len(cleaned)),
        "missing_before": missing_before,
        "missing_after": int(cleaned.isna().sum().sum()),
        "duplicates_before": duplicates_before,
        "duplicates_after": int(cleaned.duplicated().sum()),
        "outliers_removed": outliers_removed,
    }
    return cleaned, report


def save_static_plots(cleaned: pd.DataFrame, y_test: pd.Series, y_pred: np.ndarray) -> None:
    """Export Matplotlib/Seaborn figures for academic reports."""
    os.makedirs(IMAGES_DIR, exist_ok=True)
    sns.set_theme(style="whitegrid")

    # Correlation Heatmap
    corr_df = cleaned[["Area", "Bedrooms", "Bathrooms", "Age", "Price"]].copy()
    corr_df["Parking"] = (cleaned["Parking"] == "Yes").astype(int)
    plt.figure(figsize=(7, 5))
    sns.heatmap(corr_df.corr(), annot=True, fmt=".2f", cmap="Blues", linewidths=0.5)
    plt.title("Feature Correlation Heatmap")
    plt.tight_layout()
    plt.savefig(os.path.join(IMAGES_DIR, "correlation_heatmap.png"), dpi=140)
    plt.close()

    # Actual vs Predicted
    plt.figure(figsize=(7, 5))
    plt.scatter(y_test, y_pred, color="#1D4ED8", alpha=0.8)
    lims = [min(y_test.min(), y_pred.min()), max(y_test.max(), y_pred.max())]
    plt.plot(lims, lims, "--", color="#0B1D3A", linewidth=1.5, label="Ideal Fit (y = x)")
    plt.xlabel("Actual House Price (USD)")
    plt.ylabel("Predicted House Price (USD)")
    plt.title("Actual vs Predicted House Prices (Test Set)")
    plt.legend()
    plt.tight_layout()
    plt.savefig(os.path.join(IMAGES_DIR, "actual_vs_predicted.png"), dpi=140)
    plt.close()


def train_and_save(csv_path: str = DATASET_PATH, dataset_source: str = "sample") -> dict:
    """Train Multiple Linear Regression model, save .pkl artifact, and return evaluation summary."""
    os.makedirs(MODEL_DIR, exist_ok=True)
    os.makedirs(REPORTS_DIR, exist_ok=True)

    raw_df = pd.read_csv(csv_path)
    cleaned_df, cleaning_report = clean_housing_dataframe(raw_df)

    # Feature matrix X and target y
    feature_cols = ["Area", "Bedrooms", "Bathrooms", "Location", "Age", "Parking"]
    X = cleaned_df[feature_cols]
    y = cleaned_df["Price"]

    # 80% Training / 20% Testing split
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.20, random_state=42
    )

    preprocessor = ColumnTransformer(
        transformers=[
            ("num", "passthrough", ["Area", "Bedrooms", "Bathrooms", "Age"]),
            (
                "cat",
                OneHotEncoder(drop="first", handle_unknown="ignore"),
                ["Location", "Parking"],
            ),
        ]
    )

    pipeline = Pipeline(
        steps=[
            ("preprocessor", preprocessor),
            ("regressor", LinearRegression()),
        ]
    )

    pipeline.fit(X_train, y_train)
    y_pred = pipeline.predict(X_test)

    r2 = float(r2_score(y_test, y_pred))
    mse = float(mean_squared_error(y_test, y_pred))
    rmse = float(np.sqrt(mse))
    mae = float(mean_absolute_error(y_test, y_pred))

    artifact = {
        "pipeline": pipeline,
        "locations": sorted(cleaned_df["Location"].unique().tolist()),
        "dataset_source": dataset_source,
        "metrics": {
            "r2_score": round(r2, 4),
            "mse": round(mse, 2),
            "rmse": round(rmse, 2),
            "mae": round(mae, 2),
            "train_count": int(len(X_train)),
            "test_count": int(len(X_test)),
        },
        "cleaning_report": cleaning_report,
        "price_stats": {
            "count": int(len(cleaned_df)),
            "mean": round(float(y.mean()), 2),
            "min": round(float(y.min()), 2),
            "max": round(float(y.max()), 2),
        },
        "test_pairs": [
            {"actual": float(a), "predicted": float(p)}
            for a, p in zip(y_test.tolist(), y_pred.tolist())
        ],
    }

    joblib.dump(artifact, MODEL_PATH)
    save_static_plots(cleaned_df, y_test, y_pred)

    with open(METRICS_PATH, "w", encoding="utf-8") as f:
        json.dump(
            {
                "dataset_source": dataset_source,
                "metrics": artifact["metrics"],
                "cleaning_report": cleaning_report,
                "price_stats": artifact["price_stats"],
            },
            f,
            indent=2,
        )

    print("Model trained successfully!")
    print(f"  Samples  : {len(cleaned_df)} cleaned ({len(X_train)} train / {len(X_test)} test)")
    print(f"  R2 Score : {r2:.4f}")
    print(f"  MSE      : {mse:,.2f}")
    print(f"  RMSE     : ${rmse:,.2f}")
    print(f"  Saved to : {MODEL_PATH}")
    return artifact


if __name__ == "__main__":
    train_and_save()
