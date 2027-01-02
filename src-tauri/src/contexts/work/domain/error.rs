use thiserror::Error;

#[derive(Debug, Clone, Error, PartialEq, Eq)]
pub(crate) enum DomainError {
    #[error("{0}")]
    Invalid(String),
}

#[derive(Debug, Error)]
pub(crate) enum WorkError {
    #[error("{0}")]
    Domain(#[from] DomainError),
    #[error("{0}")]
    Invalid(String),
    #[error("Local storage error: {0}")]
    Storage(String),
    #[error("Could not initialize local storage: {0}")]
    Initialization(String),
    #[error("The local storage lock could not be acquired.")]
    Lock,
}
