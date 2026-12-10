export function AboutView() {
  const objectives = [
    'Build an accessible web platform that estimates residential property prices from historical housing records.',
    'Implement an end-to-end data cleaning workflow covering missing values, duplicates, data types, outliers, feature selection, and categorical encoding.',
    'Train and evaluate a Multiple Linear Regression model using an 80% training and 20% testing split with R², MSE, and RMSE metrics.',
    'Visualize feature-to-price relationships with interactive charts and correlation heatmaps for transparent interpretation.',
    'Enable custom CSV uploads, prediction history tracking, and CSV export suitable for college evaluation and viva demonstrations.',
  ];

  const outcomes = [
    'Hands-on mastery of supervised regression modeling and Ordinary Least Squares (OLS) mathematics.',
    'Practical understanding of how data quality issues (missing cells, duplicates, outliers) directly influence model accuracy.',
    'Experience applying One-Hot Encoding while avoiding the dummy variable trap via baseline reference categories.',
    'Full-stack integration connecting a trained Machine Learning pipeline to a responsive real-estate web dashboard.',
  ];

  const stack = [
    {
      category: 'Frontend Interface',
      items: 'HTML5, CSS3, Tailwind CSS, JavaScript / TypeScript, Chart.js',
    },
    {
      category: 'Backend & Submission Package',
      items: 'Python 3, Flask (included in House_Price_Prediction/app.py & train_model.py)',
    },
    {
      category: 'Machine Learning & Data',
      items: 'Multiple Linear Regression (OLS), Pandas, NumPy, Scikit-learn, Matplotlib, Seaborn, Joblib',
    },
    {
      category: 'Dataset Format',
      items: 'CSV housing dataset (Area, Bedrooms, Bathrooms, Location, Age, Parking, Price)',
    },
  ];

  return (
    <div className="space-y-8">
      <section className="space-y-2 pb-6 border-b border-slate-200 dark:border-[#1E3252]">
        <div className="text-xs font-medium text-blue-700 dark:text-sky-400">
          Academic Machine Learning Project Documentation
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
          House Price Prediction Using Machine Learning
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 max-w-3xl leading-relaxed">
          A complete, beginner-friendly real-estate valuation system built to demonstrate data
          preprocessing, exploratory data analysis, and Multiple Linear Regression from raw CSV
          ingestion through live price prediction.
        </p>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white dark:bg-[#101E36] border border-slate-200 dark:border-[#1E3252] rounded-xl p-6 space-y-3">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Problem Statement
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Real-estate pricing depends on multiple interacting structural and geographic variables
            including total square footage, room counts, property age, parking access, and
            neighborhood location. Manual appraisals are time-consuming and subjective. This project
            addresses that challenge by learning objective feature weights from historical housing
            transactions to produce fast, transparent, data-driven price estimates.
          </p>
        </section>

        <section className="bg-white dark:bg-[#101E36] border border-slate-200 dark:border-[#1E3252] rounded-xl p-6 space-y-3">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Machine Learning Algorithm
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            The system uses <strong>Multiple Linear Regression</strong> fitted via Ordinary Least
            Squares (OLS) to minimize the sum of squared residuals between actual and predicted
            prices:
          </p>
          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#091324] border border-slate-200 dark:border-[#1E3252] font-mono text-xs text-slate-800 dark:text-sky-300 overflow-x-auto">
            ŷ = β₀ + β₁(Area) + β₂(Bedrooms) + β₃(Bathrooms) + β₄(Age) + β₅(Parking) + Σ βⱼ(Locationⱼ)
          </div>
        </section>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white dark:bg-[#101E36] border border-slate-200 dark:border-[#1E3252] rounded-xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Project Objectives
          </h2>
          <ul className="space-y-2.5 text-sm text-slate-600 dark:text-slate-300">
            {objectives.map((obj, idx) => (
              <li key={obj} className="flex items-start gap-3">
                <span className="font-mono text-xs font-semibold text-blue-700 dark:text-sky-400 mt-1">
                  0{idx + 1}.
                </span>
                <span className="leading-relaxed">{obj}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="bg-white dark:bg-[#101E36] border border-slate-200 dark:border-[#1E3252] rounded-xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Learning Outcomes
          </h2>
          <ul className="space-y-2.5 text-sm text-slate-600 dark:text-slate-300">
            {outcomes.map((item, idx) => (
              <li key={item} className="flex items-start gap-3">
                <span className="font-mono text-xs font-semibold text-blue-700 dark:text-sky-400 mt-1">
                  0{idx + 1}.
                </span>
                <span className="leading-relaxed">{item}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Technologies Used & College Python/Flask Package */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-white dark:bg-[#101E36] border border-slate-200 dark:border-[#1E3252] rounded-xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Technologies Used
          </h2>
          <div className="divide-y divide-slate-100 dark:divide-[#1A2D4A] text-sm">
            {stack.map((row) => (
              <div
                key={row.category}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-6"
              >
                <span className="font-medium text-slate-900 dark:text-white shrink-0">
                  {row.category}
                </span>
                <span className="text-slate-600 dark:text-slate-300 sm:text-right">
                  {row.items}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="lg:col-span-5 bg-white dark:bg-[#101E36] border border-slate-200 dark:border-[#1E3252] rounded-xl p-6 space-y-3">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Python / Flask Submission Folder
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            In addition to this live interactive web app, the complete standalone Python + Flask +
            Scikit-learn source files are included in the repository under{' '}
            <code className="font-mono text-blue-700 dark:text-sky-400">
              House_Price_Prediction/
            </code>
            :
          </p>
          <pre className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#091324] border border-slate-200 dark:border-[#1E3252] font-mono text-[11px] leading-relaxed text-slate-700 dark:text-slate-300 overflow-x-auto">
{`House_Price_Prediction/
├── app.py
├── train_model.py
├── requirements.txt
├── README.md
├── dataset/house_data.csv
├── model/house_model.pkl
├── templates/
│   ├── index.html
│   ├── prediction.html
│   ├── dataset.html
│   ├── visualization.html
│   └── about.html
├── static/{css,js,images}/
└── reports/`}
          </pre>
        </section>
      </div>
    </div>
  );
}
