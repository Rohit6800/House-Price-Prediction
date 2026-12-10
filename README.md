# House Price Prediction Using Machine Learning

## 1. Project Introduction
**House Price Prediction Using Machine Learning** is an interactive real-estate valuation and analytics web application built for college Machine Learning coursework, practical evaluation, and viva demonstrations. It predicts residential property prices from historical housing records using a **Multiple Linear Regression** model.

This workspace includes:
1. **Live Interactive Web Dashboard** (root Vite + React + TypeScript + Tailwind CSS + Chart.js app running on port 3000) with a complete in-browser Ordinary Least Squares (OLS) Multiple Linear Regression engine, 6-stage interactive Data Cleaning pipeline, CSV upload, and 7 interactive charts.
2. **Standalone Python + Flask + Scikit-learn College Submission Package** inside `House_Price_Prediction/` matching the standard Python ML folder structure (`app.py`, `train_model.py`, `requirements.txt`, `dataset/house_data.csv`, `model/`, `templates/`, `static/`, `reports/`).

---

## 2. Problem Statement
Estimating residential real-estate prices accurately requires weighing multiple interdependent variables—including total square footage, bedrooms, bathrooms, neighborhood location, house age, and parking availability. Manual property appraisals are slow and subjective. This project applies supervised Machine Learning to learn quantitative feature weights directly from historical housing data and deliver transparent, reproducible price estimates.

---

## 3. Objectives
- Collect and inspect structured housing records in CSV format.
- Perform systematic data cleaning: missing value handling, duplicate removal, data type normalization, IQR outlier filtering, feature selection, and categorical encoding.
- Implement **Multiple Linear Regression** using an 80% training and 20% testing split.
- Evaluate model performance using **R² Score**, **Mean Squared Error (MSE)**, and **Root Mean Squared Error (RMSE)**.
- Provide interactive visual analytics (price distribution, feature scatter plots, correlation heatmap, and actual vs predicted plots).
- Deliver a responsive Light/Dark mode web interface with input validation, custom CSV upload, prediction history, and CSV export.

---

## 4. Technologies Used
- **Frontend**: HTML5, CSS3, Tailwind CSS, JavaScript / TypeScript, Chart.js
- **Backend (Python Submission)**: Python 3.9+, Flask
- **Machine Learning**: Pandas, NumPy, Scikit-learn, Joblib, Matplotlib, Seaborn
- **Dataset**: Structured CSV (`Area, Bedrooms, Bathrooms, Location, Age, Parking, Price`)

---

## 5. Dataset Description
The included demonstration file `House_Price_Prediction/dataset/house_data.csv` contains **126 raw synthetic housing records** clearly marked as a **Sample Demonstration Dataset** (users can upload any real-world CSV with matching columns):

| Column | Type | Description |
| :--- | :--- | :--- |
| `Area` | Numeric | Property floor area in square feet |
| `Bedrooms` | Integer | Total number of bedrooms |
| `Bathrooms` | Numeric | Total number of bathrooms |
| `Location` | Categorical | Neighborhood zone (`Downtown`, `Midtown`, `Rural`, `Suburban`, `Waterfront`) |
| `Age` | Numeric | Age of the property in years |
| `Parking` | Categorical | Parking availability (`Yes` or `No`) |
| `Price` | Numeric (Target) | Sale price in USD |

The raw CSV intentionally includes 3 missing cells, 3 exact duplicate rows, 2 formatting inconsistencies, and 2 extreme outliers so the **Dataset Explorer** and **Data Cleaning** modules demonstrate authentic before/after preprocessing.

---

## 6. Machine Learning Workflow
1. **Load Dataset**: Parse CSV and validate required columns.
2. **Preprocess Data**: Normalize strings, impute/drop missing cells, remove duplicates, filter extreme `1.5 × IQR` outliers.
3. **Encode Features**: Binary-encode `Parking` (`Yes=1, No=0`) and One-Hot Encode `Location` (dropping the baseline category to prevent multicollinearity).
4. **Train-Test Split**: Split cleaned records into **80% Training** and **20% Testing** with a reproducible random seed (`42`).
5. **Model Training**: Fit Multiple Linear Regression (`ŷ = β₀ + β₁x₁ + ... + βₚxₚ`) via Ordinary Least Squares.
6. **Model Serialization**: Persist the trained pipeline to `House_Price_Prediction/model/house_model.pkl` via `joblib`.
7. **Evaluation & Inference**: Compute held-out test metrics and serve real-time predictions.

---

## 7. Evaluation Metrics
- **R² Score (Coefficient of Determination)**: Proportion of variance in house prices explained by the model (`1.0` is a perfect fit).
- **Mean Squared Error (MSE)**: Average squared difference between actual and predicted prices.
- **Root Mean Squared Error (RMSE)**: Square root of MSE expressed in USD for intuitive error magnitude.

---

## 8. Installation & Running Instructions

### Option A: Run the Standalone Python + Flask App (`House_Price_Prediction/`)
```bash
cd House_Price_Prediction
python -m venv venv
# Windows: venv\Scripts\activate
# macOS / Linux: source venv/bin/activate
pip install -r requirements.txt

# 1. Train the Multiple Linear Regression model & save house_model.pkl
python train_model.py

# 2. Launch the Flask web application
python app.py
```
Open `http://127.0.0.1:5000` in your browser.

### Option B: Run the Live React + TypeScript Dashboard (Root Directory)
```bash
npm install
npm run dev
```
Open `http://localhost:3000` in your browser.

---

## 9. Project Features
- **Home Dashboard**: 5 KPI metrics and 5 interactive charts (Price Distribution, Area vs Price, Bedrooms vs Price, Correlation Heatmap, Actual vs Predicted).
- **House Price Prediction**: Validated input form, live model valuation, feature contribution breakdown, benchmark chart, prediction history, and CSV download.
- **Dataset Explorer**: Raw/cleaned toggle, search & filters, missing value & duplicate audit, descriptive statistics, sample CSV download, and custom CSV upload.
- **Data Cleaning**: Interactive 6-stage pipeline with live before/after statistics and encoded matrix preview.
- **ML Model**: Configurable train/test split & random seed, live retraining, R²/MSE/RMSE metrics, and β coefficient weights.
- **Data Visualization**: 7 interactive charts with dynamic location filtering.
- **Light & Dark Mode**: Fully paired real-estate navy, white, and sky-blue theme.
