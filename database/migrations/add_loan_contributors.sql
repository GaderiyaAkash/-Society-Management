-- Apply once to an existing MySQL database.
CREATE TABLE loan_contributors (
    id INT AUTO_INCREMENT PRIMARY KEY,
    loan_transaction_id INT NOT NULL,
    lender_member_id INT NOT NULL,
    UNIQUE KEY unique_loan_contributor (loan_transaction_id, lender_member_id),
    INDEX idx_loan_contributor_lender (lender_member_id),
    FOREIGN KEY (loan_transaction_id) REFERENCES loan_transactions(id) ON DELETE CASCADE,
    FOREIGN KEY (lender_member_id) REFERENCES members(id) ON DELETE CASCADE
) ENGINE=InnoDB;
