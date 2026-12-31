use super::error::DomainError;
use serde::{Deserialize, Serialize};
use std::str::FromStr;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "PascalCase")]
pub(crate) enum ItemType {
    Goal,
    Area,
    Project,
    Initiative,
    Task,
}

impl ItemType {
    pub(crate) fn rank(self) -> u8 {
        match self {
            Self::Goal => 0,
            Self::Area => 1,
            Self::Project => 2,
            Self::Initiative => 3,
            Self::Task => 4,
        }
    }

    pub(crate) fn as_str(self) -> &'static str {
        match self {
            Self::Goal => "Goal",
            Self::Area => "Area",
            Self::Project => "Project",
            Self::Initiative => "Initiative",
            Self::Task => "Task",
        }
    }

    pub(crate) fn promoted_status(self) -> Result<ItemStatus, DomainError> {
        match self {
            Self::Initiative => Ok(ItemStatus::Refinement),
            Self::Goal | Self::Area | Self::Project => Ok(ItemStatus::Active),
            Self::Task => Err(DomainError::Invalid("A task cannot be a parent.".into())),
        }
    }
}

impl FromStr for ItemType {
    type Err = DomainError;

    fn from_str(value: &str) -> Result<Self, Self::Err> {
        match value {
            "Goal" => Ok(Self::Goal),
            "Area" => Ok(Self::Area),
            "Project" => Ok(Self::Project),
            "Initiative" => Ok(Self::Initiative),
            "Task" => Ok(Self::Task),
            _ => Err(DomainError::Invalid("Unknown item type.".into())),
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub(crate) enum ItemStatus {
    Backlog,
    #[serde(rename = "To Do")]
    ToDo,
    Refinement,
    Active,
    Suspended,
    Execution,
    Validation,
    Done,
    Canceled,
}

impl ItemStatus {
    pub(crate) fn is_terminal(self) -> bool {
        matches!(self, Self::Done | Self::Canceled)
    }

    pub(crate) fn as_str(self) -> &'static str {
        match self {
            Self::Backlog => "Backlog",
            Self::ToDo => "To Do",
            Self::Refinement => "Refinement",
            Self::Active => "Active",
            Self::Suspended => "Suspended",
            Self::Execution => "Execution",
            Self::Validation => "Validation",
            Self::Done => "Done",
            Self::Canceled => "Canceled",
        }
    }

    pub(crate) fn allowed_for(self, item_type: ItemType) -> bool {
        use ItemStatus::*;
        match self {
            Backlog | Done | Canceled => true,
            ToDo => item_type == ItemType::Task,
            Refinement => item_type == ItemType::Initiative,
            Execution | Validation => matches!(item_type, ItemType::Task | ItemType::Initiative),
            Active | Suspended => matches!(
                item_type,
                ItemType::Goal | ItemType::Area | ItemType::Project
            ),
        }
    }

    pub(crate) fn should_promote_ancestors(self) -> bool {
        self != Self::Backlog && !self.is_terminal()
    }
}

impl FromStr for ItemStatus {
    type Err = DomainError;

    fn from_str(value: &str) -> Result<Self, Self::Err> {
        match value {
            "Backlog" => Ok(Self::Backlog),
            "To Do" => Ok(Self::ToDo),
            "Refinement" => Ok(Self::Refinement),
            "Active" => Ok(Self::Active),
            "Suspended" => Ok(Self::Suspended),
            "Execution" => Ok(Self::Execution),
            "Validation" => Ok(Self::Validation),
            "Done" => Ok(Self::Done),
            "Canceled" => Ok(Self::Canceled),
            _ => Err(DomainError::Invalid("Unknown item status.".into())),
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub(crate) enum ItemPriority {
    Highest,
    High,
    Medium,
    Low,
    Lowest,
}

impl ItemPriority {
    pub(crate) fn as_str(self) -> &'static str {
        match self {
            Self::Highest => "highest",
            Self::High => "high",
            Self::Medium => "medium",
            Self::Low => "low",
            Self::Lowest => "lowest",
        }
    }
}

impl FromStr for ItemPriority {
    type Err = DomainError;

    fn from_str(value: &str) -> Result<Self, Self::Err> {
        match value {
            "highest" => Ok(Self::Highest),
            "high" => Ok(Self::High),
            "medium" => Ok(Self::Medium),
            "low" => Ok(Self::Low),
            "lowest" => Ok(Self::Lowest),
            _ => Err(DomainError::Invalid("Unknown item priority.".into())),
        }
    }
}
