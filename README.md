# Meridian Retail – Sales Intelligence Dashboard

## Project Overview
Meridian Retail Sales Intelligence Dashboard is an AI-assisted retail analytics application built using Google AI Studio.

The application helps retail business users analyze sales performance across multiple stores and regions using interactive dashboards, KPIs, charts, filters, and business insights.

## Dataset
This project uses two synthetic Excel datasets:

- `retail_weekly_sales.xlsx` – Weekly retail sales data.
- `store_master.xlsx` – Store reference information.

The datasets are connected using Store ID.

## Key Features

### 1. Excel Data Upload
- Upload retail sales and store master Excel files.
- Validate uploaded data.
- Identify missing or invalid values.
- Detect unmatched Store IDs.

### 2. KPI Dashboard
- Net Sales
- Target Achievement
- Average Transaction Value
- Return Rate
- Discount Rate
- Conversion Rate

### 3. Visual Analytics
- Weekly Sales Trend
- Sales by Region
- Category Performance
- Store Leaderboard
- Stockout Risk Analysis

### 4. Interactive Filters
- Week
- Region
- Store
- City
- Store Format
- Product Category

### 5. Business Insights
- Best and Worst Performing Regions
- Stores Missing Targets
- High Return Rate Categories

### 6. Export Options
- Download filtered data as Excel.
- Download filtered data as CSV.
- Download Business Insights as TXT.

## Business Calculations

- Target Achievement = Net Sales / Target Sales × 100
- Average Transaction Value = Net Sales / Transactions
- Return Rate = Return Amount / Net Sales × 100
- Conversion Rate = Transactions / Visitors × 100 (when visitor data is available)

## Testing and Validation
The application was tested for:
- Excel file upload and validation.
- KPI calculations.
- Interactive filters and reset functionality.
- Dashboard charts and business insights.
- Excel, CSV, and TXT exports.
- Invalid date and missing data handling.

All calculations are subject to human validation against the uploaded datasets.

## Technology
- Google AI Studio App Builder
- Excel / CSV data processing
- Interactive dashboard visualizations

## Assignment
Stack AI Foundation – AI Native App Building – Level 1

**Project:** AI-Assisted App Building – Retail Sales Intelligence App
